import type { User } from "../auth";
import { asCustomer, q, tx, type Viewer } from "../db";
import { sendEmail } from "../email";
import { env, isDemo } from "../env";
import { audit, track } from "../guard";
import { AppError, notFound } from "../http";
import { formatINR } from "../domain/money";
import { token } from "../crypto";
import { activeProvider, capturePayment, checkoutSignatureValid, createProviderOrder, fetchPayment, orderPayments, refundPayment, type RzPayment } from "../payments/provider";
import { setStatus } from "../research/runner";
import { afterPayment, announce } from "./publish";

export async function completePlan() {
  const [p] = await q("select id, name, amount_inr, features from pricing_plans where code = 'complete' and active");
  return (p ?? null) as { id: string; name: string; amount_inr: number; features: string[] } | null;
}

export async function startCheckout(user: User, v: Viewer, reportId: string) {
  const [r] = await asCustomer(v, (t) => t("select id, status, can_purchase, session_id from reports where id = $1", [reportId]));
  if (!r) throw notFound();
  if (!["preliminary_ready", "awaiting_payment"].includes(r.status)) throw new AppError(409, r.status === "draft" || r.status === "submitted" || r.status === "research_in_progress" ? "The preliminary assessment isn't finished yet." : "This report has already been paid for.", "not_payable");
  if (!r.can_purchase) throw new AppError(409, "There isn't enough evidence to sell this report yet.", "low_coverage");
  const provider = activeProvider();
  if (!provider) throw new AppError(503, "Payments are not available right now. Your assessment is saved.", "payments_unavailable");
  const plan = await completePlan();
  if (!plan) throw new AppError(503, "This report isn't on sale right now.");

  const [open] = await q("select * from payment_orders where report_id = $1 and user_id = $2 and provider = $3 and amount_inr = $4 and status in ('created','failed') order by created_at desc limit 1", [reportId, user.id, provider, plan.amount_inr]);
  if (open) return pub(open, user);
  const receipt = `PDNA-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${token(4).replace(/[^a-z0-9]/gi, "X").toUpperCase()}`;
  const providerOrderId = await createProviderOrder(provider, plan.amount_inr, receipt);
  const order = await tx(async (t) => {
    const [o] = await t("insert into payment_orders (user_id, report_id, plan_id, provider, provider_order_id, amount_inr, receipt_no, is_demo) values ($1,$2,$3,$4,$5,$6,$7,$8) returning *", [user.id, reportId, plan.id, provider, providerOrderId, plan.amount_inr, receipt, isDemo()]);
    await setStatus(t, reportId, "awaiting_payment", user.id);
    return o;
  });
  await track("checkout_started", { sessionId: r.session_id, props: { amount_inr: plan.amount_inr, provider } });
  return pub(order, user);
}
const pub = (o: Record<string, unknown>, user: User) => ({ orderId: o.id as string, provider: o.provider as string, providerOrderId: o.provider_order_id as string, amountInr: o.amount_inr as number, keyId: o.provider === "razorpay" ? env().RAZORPAY_KEY_ID : null, email: user.email });

type Via = "checkout" | "webhook" | "reconciliation" | "simulated";
/** The only place a report is unlocked. Idempotent: checkout, webhook and reconciliation can all arrive, in any order. */
async function fulfil(providerOrderId: string, paymentId: string, amountInr: number, method: string | null, via: Via) {
  const res = await tx(async (t) => {
    const [o] = await t("select o.*, r.session_id, pr.email from payment_orders o join profiles pr on pr.id = o.user_id left join reports r on r.id = o.report_id where o.provider_order_id = $1 for update of o", [providerOrderId]);
    if (!o) throw notFound();
    if (o.provider === "simulated" && (via !== "simulated" || !isDemo())) throw new AppError(403, "Not available.");
    if (o.amount_inr !== amountInr) throw new AppError(409, "The amount paid doesn't match the order. Contact support.", "amount_mismatch");
    if (["paid", "refund_requested", "refunded"].includes(o.status)) return { o, fresh: false, delivered: false };
    await t("insert into payment_transactions (order_id, provider_payment_id, status, method, amount_inr, confirmed_via) values ($1,$2,'captured',$3,$4,$5) on conflict (provider_payment_id) do update set status = 'captured', confirmed_via = excluded.confirmed_via, failure_reason = null", [o.id, paymentId, method, amountInr, via]);
    await t("update payment_orders set status = 'paid', paid_at = now() where id = $1", [o.id]);
    await t("insert into report_entitlements (user_id, report_id, order_id) values ($1,$2,$3) on conflict (user_id, report_id) do update set order_id = excluded.order_id, revoked_at = null", [o.user_id, o.report_id, o.id]);
    await setStatus(t, o.report_id, "payment_confirmed");
    const delivered = await afterPayment(t, o.report_id);
    await audit(o.user_id, "payment_confirmed", "order", o.id, { via, amount_inr: amountInr }, t);
    return { o, fresh: true, delivered };
  });
  if (res.fresh) {
    await track("payment_completed", { sessionId: res.o.session_id, props: { amount_inr: amountInr, provider: res.o.provider } });
    await sendEmail(res.o.email, `Receipt ${res.o.receipt_no}`, [`We received ${formatINR(amountInr)} for your Property DNA report. Receipt number ${res.o.receipt_no}.`, res.delivered ? "Your report is ready." : "Your report is with an analyst. We'll email you when it's ready."], { label: "View report", href: `${env().APP_URL}/report/${res.o.report_id}` });
    if (res.delivered) await announce(res.o.report_id);
  }
  return { reportId: res.o.report_id as string, orderId: res.o.id as string };
}

async function recordFailure(providerOrderId: string, paymentId: string, reason: string) {
  const [o] = await q("select o.id, o.amount_inr, r.session_id from payment_orders o left join reports r on r.id = o.report_id where o.provider_order_id = $1", [providerOrderId]);
  if (!o) return;
  // A late failure notice must never undo a captured payment.
  const added = await q("insert into payment_transactions (order_id, provider_payment_id, status, amount_inr, confirmed_via, failure_reason) values ($1,$2,'failed',$3,$4,$5) on conflict (provider_payment_id) do nothing returning id", [o.id, paymentId, o.amount_inr, paymentId.startsWith("sim_") ? "simulated" : "webhook", reason.slice(0, 200)]);
  await q("update payment_orders set status = 'failed' where id = $1 and status = 'created'", [o.id]);
  if (added.length) await track("payment_failed", { sessionId: o.session_id });
}

async function ownOrder(v: Viewer, orderId: string) {
  const [o] = await asCustomer(v, (t) => t("select id, provider, provider_order_id, amount_inr, status, report_id from payment_orders where id = $1", [orderId]));
  if (!o) throw notFound();
  return o;
}

async function fulfilFromProvider(p: RzPayment, via: Via) {
  let pay = p;
  if (pay.status === "authorized") pay = await capturePayment(pay);
  if (pay.status !== "captured" || pay.currency !== "INR") throw new AppError(409, "The payment hasn't completed yet. We'll update this page when it does.", "not_captured");
  return fulfil(pay.order_id, pay.id, pay.amount / 100, pay.method ?? null, via);
}

/** The browser's success message only starts this check. The signature and Razorpay's own record decide. */
export async function verifyCheckout(v: Viewer, i: { orderId: string; paymentId: string; signature: string }) {
  const o = await ownOrder(v, i.orderId);
  if (o.provider !== "razorpay" || !checkoutSignatureValid(o.provider_order_id, i.paymentId, i.signature)) throw new AppError(400, "We couldn't verify this payment. If money left your account, contact support.", "bad_signature");
  const p = await fetchPayment(i.paymentId);
  if (p.order_id !== o.provider_order_id) throw new AppError(400, "We couldn't verify this payment.", "bad_signature");
  return fulfilFromProvider(p, "checkout");
}

export async function simulate(v: Viewer, orderId: string, outcome: "success" | "failure") {
  if (!isDemo()) throw notFound();
  const o = await ownOrder(v, orderId);
  if (o.provider !== "simulated") throw notFound();
  if (outcome === "failure") { await recordFailure(o.provider_order_id, `sim_pay_${token(10)}`, "Simulated failure"); return { failed: true as const, reportId: o.report_id as string }; }
  return fulfil(o.provider_order_id, `sim_pay_${token(10)}`, o.amount_inr, "simulated", "simulated");
}

export async function handleWebhook(eventId: string, event: { event: string; payload?: { payment?: { entity: RzPayment }; refund?: { entity: { id: string; payment_id: string; status: string } } } }) {
  const [seen] = await q("insert into payment_webhook_events (event_id, event_type) values ($1,$2) on conflict (event_id) do update set event_type = excluded.event_type returning processed_at", [eventId, event.event]);
  if (seen.processed_at) return;
  const pay = event.payload?.payment?.entity;
  if ((event.event === "payment.captured" || event.event === "order.paid") && pay) {
    const known = await q("select 1 from payment_orders where provider_order_id = $1", [pay.order_id]);
    if (known.length) await fulfilFromProvider(pay, "webhook");
  } else if (event.event === "payment.failed" && pay) await recordFailure(pay.order_id, pay.id, pay.error_description ?? "Payment failed");
  else if (event.event === "refund.processed" && event.payload?.refund) await finishRefund(event.payload.refund.entity.id);
  await q("update payment_webhook_events set processed_at = now() where event_id = $1", [eventId]);
}

/** Asks Razorpay what really happened to an order. Used when neither the browser nor the webhook reported back. */
export async function reconcile(orderId: string, actor: string): Promise<string> {
  const [o] = await q("select provider, provider_order_id, status from payment_orders where id = $1", [orderId]);
  if (!o) throw notFound();
  if (o.provider === "simulated") return "Simulated orders have nothing to reconcile.";
  const paid = (await orderPayments(o.provider_order_id)).items.find((p) => p.status === "captured" || p.status === "authorized");
  await audit(actor, "reconciled", "order", orderId, { found: !!paid });
  if (!paid) return "Razorpay has no successful payment for this order.";
  await fulfilFromProvider(paid, "reconciliation");
  return "Payment found and applied.";
}

/* Refunds */
export async function requestRefund(v: Viewer, userId: string, orderId: string, reason: string) {
  const o = await ownOrder(v, orderId);
  if (o.status !== "paid") throw new AppError(409, "This payment can't be refunded, or a request is already open.");
  await tx(async (t) => {
    await t("insert into refunds (order_id, requested_by, reason) values ($1,$2,$3) on conflict (order_id) do update set status = 'requested', reason = excluded.reason", [orderId, userId, reason]);
    await t("update payment_orders set status = 'refund_requested' where id = $1", [orderId]);
    await audit(userId, "refund_requested", "order", orderId, {}, t);
  });
  await track("refund_requested");
}

export async function decideRefund(refundId: string, admin: string, approve: boolean, note: string) {
  const [r] = await q("update refunds set status = $2, decided_by = $3, decision_note = $4 where id = $1 and status = 'requested' returning id, order_id", [refundId, approve ? "processing" : "declined", admin, note || null]);
  if (!r) throw new AppError(409, "This refund has already been decided.");
  await audit(admin, approve ? "refund_approved" : "refund_declined", "refund", refundId);
  if (!approve) { await q("update payment_orders set status = 'paid' where id = $1", [r.order_id]); return; }
  const [o] = await q("select o.provider, o.amount_inr, t.provider_payment_id from payment_orders o join payment_transactions t on t.order_id = o.id and t.status = 'captured' where o.id = $1", [r.order_id]);
  if (o.provider === "simulated") { await q("update refunds set provider_refund_id = $2 where id = $1", [refundId, `sim_refund_${refundId}`]); return finishRefund(`sim_refund_${refundId}`); }
  try {
    const res = await refundPayment(o.provider_payment_id, o.amount_inr);
    await q("update refunds set provider_refund_id = $2 where id = $1", [refundId, res.id]);
    if (res.status === "processed") await finishRefund(res.id);
  } catch (e) {
    await q("update refunds set status = 'requested', decided_by = null where id = $1", [refundId]);
    throw e;
  }
}
async function finishRefund(providerRefundId: string) {
  await tx(async (t) => {
    const [r] = await t("update refunds set status = 'completed' where provider_refund_id = $1 and status = 'processing' returning order_id", [providerRefundId]);
    if (!r) return;
    const [o] = await t("update payment_orders set status = 'refunded' where id = $1 returning report_id", [r.order_id]);
    await t("update report_entitlements set revoked_at = now() where order_id = $1", [r.order_id]);
    if (o.report_id) await setStatus(t, o.report_id, "refunded");
  });
}
