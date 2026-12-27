import { createHmac, randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { asCustomer, getDb, q, setDbForTests, type Viewer } from "@/lib/db";
import { resetEnvForTests } from "@/lib/env";
import { answer, fillSample, loadAnswers, startSession, submitSession } from "@/lib/services/intake";
import { runResearch } from "@/lib/research/runner";
import { paidReport, reportHead } from "@/lib/services/reports";
import { decideRefund, handleWebhook, reconcile, requestRefund, simulate, startCheckout, verifyCheckout } from "@/lib/services/payments";
import { approveAndDeliver } from "@/lib/services/publish";
import { applyRetention, eraseAccount } from "@/lib/services/account";
import { webhookSignatureValid } from "@/lib/payments/provider";
import { DEMO, demoAnswers } from "@/lib/demo/fixtures";
import type { User } from "@/lib/auth";

/** Set TEST_DATABASE_URL_DEMO and TEST_DATABASE_URL_PROD to empty databases to run this against real PostgreSQL. */
const urls = { demo: process.env.TEST_DATABASE_URL_DEMO, production: process.env.TEST_DATABASE_URL_PROD };
async function boot(mode: "demo" | "production", extra: Record<string, string> = {}) {
  for (const k of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET", "DATABASE_URL", "AI_API_KEY", "RESEND_API_KEY"]) delete process.env[k];
  Object.assign(process.env, { APP_MODE: mode, LOCAL_DB_DIR: "memory://", APP_SECRET: "x".repeat(40), ...extra });
  if (urls[mode]) process.env.DATABASE_URL = urls[mode]; else if (mode === "production") process.env.DATABASE_URL = "postgres://unused";
  resetEnvForTests(); setDbForTests(undefined);
  if (urls[mode]) {
    const { default: postgres } = await import("postgres"); const { migrate } = await import("@/lib/db"); const s = postgres(urls[mode]!, { max: 1, onnotice: () => {} });
    await migrate({ q: async (t, p = []) => (await s.unsafe(t, p as never[])) as never, exec: async (t) => { await s.unsafe(t); }, tx: async () => { throw new Error(); }, close: () => s.end() }); await s.end();
  } else if (mode === "production") {
    const { PGlite } = await import("@electric-sql/pglite"); const { migrate } = await import("@/lib/db"); const pg = await PGlite.create("memory://");
    const db = { q: async (t: string, p: unknown[] = []) => (await pg.query(t, p as never[])).rows as never, exec: async (t: string) => { await pg.exec(t); }, tx: (fn: never) => pg.transaction((t) => (fn as (q: unknown) => Promise<unknown>)(async (s: string, p: unknown[] = []) => (await t.query(s, p as never[])).rows)) as never, close: () => pg.close() };
    await migrate(db as never); setDbForTests(db as never);
  }
  await getDb();
}
async function user(): Promise<{ u: User; v: Viewer }> { const email = `${randomUUID()}@example.com`; const [p] = await q("insert into profiles (email, terms_accepted_at) values ($1, now()) returning id", [email]); return { u: { id: p.id, email, fullName: null, roles: ["customer"] }, v: { userId: p.id, guestHash: null } }; }
async function submitted(v: Viewer, project: string | null = "Zervanya Skyline") {
  const s = await startSession(v);
  if (project) { await answer(v, s, "project", project); await fillSample(v, s); }
  else { const a = DEMO[0]; for (const k of Object.keys(demoAnswers(a))) { const r = await answer(v, s, k, k === "project" ? "Real World Towers" : a.raw[k]); if (r.error) throw new Error(r.error); } }
  const id = await submitSession(v, s, true); await runResearch(id); return id;
}

describe("demo mode", () => {
  beforeAll(() => boot("demo")); afterAll(async () => { await (await getDb()).close(); setDbForTests(undefined); });

  it("takes a sample from guest to delivered, and only after payment", async () => {
    const { u, v } = await user(), id = await submitted(v);
    expect((await reportHead(v, id)).status).toBe("preliminary_ready"); expect(await paidReport(v, id)).toBeNull();
    const o = await startCheckout(u, v, id); expect((await startCheckout(u, v, id)).orderId).toBe(o.orderId); // re-opening checkout reuses the order
    await simulate(v, o.orderId, "failure"); expect(await paidReport(v, id)).toBeNull();
    await simulate(v, o.orderId, "success"); await simulate(v, o.orderId, "success");
    const r = (await paidReport(v, id))!; expect(r.version).toBe(1); expect(r.reviewed).toBe(false); expect(r.content.meta.isDemo).toBe(true); expect((await reportHead(v, id)).status).toBe("delivered");
  });

  it("hides one customer's rows from another at the database", async () => {
    const a = await user(), b = await user(), id = await submitted(a.v); const o = await startCheckout(a.u, a.v, id); await simulate(a.v, o.orderId, "success");
    const strangers: Viewer[] = [b.v, { userId: null, guestHash: null }, { userId: null, guestHash: "guess" }];
    for (const s of strangers) for (const t of ["analysis_sessions", "reports", "report_versions", "report_sections", "properties", "payment_orders", "chat_messages", "property_answers", "report_entitlements"]) expect(await asCustomer(s, (x) => x(`select * from ${t}`))).toHaveLength(0);
    await expect(simulate(b.v, o.orderId, "success")).rejects.toThrow(); await expect(requestRefund(b.v, b.u.id, o.orderId, "mine now")).rejects.toThrow();
    // The customer role can't write, or read internal tables, even for its own rows.
    await expect(asCustomer(a.v, (x) => x("update reports set can_purchase = true"))).rejects.toThrow(/permission/); await expect(asCustomer(a.v, (x) => x("select * from research_findings"))).rejects.toThrow(/permission/); await expect(asCustomer(a.v, (x) => x("insert into report_entitlements (user_id, report_id, order_id) values (null, null, null)"))).rejects.toThrow(/permission/);
  });

  it("never gives a real property fictional findings, and won't sell it", async () => {
    const { u, v } = await user(), id = await submitted(v, null), h = await reportHead(v, id);
    expect(h.canPurchase).toBe(false); expect(h.jobs.filter((j) => j.status === "needs_analyst").length).toBeGreaterThan(3);
    const f = await q("select distinct provider_key from research_findings f join reports r on r.property_id = f.property_id where r.id = $1", [id]); expect(f.map((x) => x.provider_key)).toEqual(["customer-answers"]);
    await expect(startCheckout(u, v, id)).rejects.toThrow(/enough evidence/);
  });

  it("ends access when a refund completes, and publishes a new version after a correction", async () => {
    const { u, v } = await user(), staff = await user(), id = await submitted(v); const o = await startCheckout(u, v, id); await simulate(v, o.orderId, "success");
    await expect(q("update report_versions set change_note = 'edited' where report_id = $1", [id])).rejects.toThrow(/cannot be changed/);
    await expect(approveAndDeliver(id, staff.u.id, null)).rejects.toThrow(/analyst review/);
    await q("update reports set status = 'correction_requested' where id = $1", [id]); await approveAndDeliver(id, staff.u.id, "Fixed");
    const r = (await paidReport(v, id))!; expect(r.version).toBe(2); expect(r.reviewed).toBe(true);
    await requestRefund(v, u.id, o.orderId, "Changed my mind"); const [f] = await q("select id from refunds where order_id = $1", [o.orderId]); await decideRefund(f.id, staff.u.id, true, "");
    expect(await paidReport(v, id)).toBeNull(); expect((await reportHead(v, id)).status).toBe("refunded"); await expect(decideRefund(f.id, staff.u.id, true, "")).rejects.toThrow(/already/);
  });

  it("erases a customer but keeps the payment record without their name", async () => {
    const { u, v } = await user(), id = await submitted(v); const o = await startCheckout(u, v, id); await simulate(v, o.orderId, "success"); await eraseAccount(u.id, u.id);
    expect(await q("select 1 from analysis_sessions where user_id = $1", [u.id])).toHaveLength(0); const [p] = await q("select email, full_name from profiles where id = $1", [u.id]); expect(p.email).toMatch(/^erased-/); expect(await q("select 1 from payment_orders where id = $1", [o.orderId])).toHaveLength(1);
  });

  it("clears idle guest conversations", async () => { const v = { userId: null, guestHash: randomUUID() }, s = await startSession(v); await q("update analysis_sessions set last_active_at = now() - interval '31 days' where id = $1", [s]); expect((await applyRetention()).guests).toBe(1); expect(Object.keys(await loadAnswers(s))).toHaveLength(0); });

  it("refuses live payment keys", () => { process.env.RAZORPAY_KEY_ID = "rzp_live_x"; process.env.RAZORPAY_KEY_SECRET = "s"; resetEnvForTests(); return import("@/lib/env").then(({ env }) => { expect(() => env()).toThrow(/test keys/); delete process.env.RAZORPAY_KEY_ID; delete process.env.RAZORPAY_KEY_SECRET; resetEnvForTests(); }); });
});

describe("production mode with Razorpay", () => {
  const SECRET = "key_secret", HOOK = "hook_secret"; let n = 0, payments: Record<string, object> = {};
  beforeAll(() => boot("production", { RAZORPAY_KEY_ID: "rzp_test_abc", RAZORPAY_KEY_SECRET: SECRET, RAZORPAY_WEBHOOK_SECRET: HOOK })); afterAll(async () => { vi.unstubAllGlobals(); await (await getDb()).close(); setDbForTests(undefined); });
  beforeEach(() => { payments = {}; vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { method?: string }) => {
    const u = String(url), ok = (d: object) => new Response(JSON.stringify(d)); if (u.endsWith("/orders") && init?.method === "POST") return ok({ id: `order_${++n}_${randomUUID()}` });
    const list = u.match(/orders\/([^/]+)\/payments/); if (list) return ok({ items: Object.values(payments).filter((p) => (p as { order_id: string }).order_id === list[1]) }); const one = u.match(/payments\/([^/]+)$/); return one && payments[one[1]] ? ok(payments[one[1]]) : new Response("{}", { status: 404 }); })); });
  /** A report with enough analyst evidence to be sold. */
  async function sellable() {
    const c = await user(), id = await submitted(c.v, null); const { insertFinding, insertComparable, refreshPreliminary } = await import("@/lib/services/evidence"); const [r] = await q("select property_id from reports where id = $1", [id]);
    for (const f of DEMO[0].findings) await insertFinding(q, r.property_id, "analyst", f); for (const x of DEMO[0].comparables) await insertComparable(q, r.property_id, x); await refreshPreliminary(id); return { ...c, id, order: await startCheckout(c.u, c.v, id) };
  }
  const sign = (o: string, p: string) => createHmac("sha256", SECRET).update(`${o}|${p}`).digest("hex"); const pay = (o: string, x: object = {}) => { const id = `pay_${randomUUID()}`; payments[id] = { id, order_id: o, amount: 99900, currency: "INR", status: "captured", method: "upi", ...x }; return id; };

  it("rejects demo rows and simulated payments in the database itself", async () => {
    const { u, v } = await user(); await expect(q("insert into developers (name, is_demo) values ('x', true)")).rejects.toThrow(/mismatch/); await expect(q("insert into payment_orders (user_id, provider, provider_order_id, amount_inr, is_demo) values ($1,'simulated','s1',999,false)", [u.id])).rejects.toThrow(); await expect(q("update app_settings set value = '\"demo\"' where key = 'mode'")).rejects.toThrow(/permanently/);
    const s = await startSession(v); await answer(v, s, "project", "Zervanya Skyline"); await expect(fillSample(v, s)).rejects.toThrow(/demo/); const [d] = await q("select demo_key from analysis_sessions where id = $1", [s]); expect(d.demo_key).toBeNull(); await expect(simulate(v, randomUUID(), "success")).rejects.toThrow();
  });
  it("sends a paid report to an analyst and never publishes it unreviewed", async () => {
    const { v, id, order } = await sellable(), p = pay(order.providerOrderId); await verifyCheckout(v, { orderId: order.orderId, paymentId: p, signature: sign(order.providerOrderId, p) });
    expect((await reportHead(v, id)).status).toBe("analyst_review"); expect(await paidReport(v, id)).toBeNull(); const a = await user(); await approveAndDeliver(id, a.u.id, null); expect((await paidReport(v, id))!.reviewed).toBe(true);
  });
  it("refuses a forged signature, a wrong amount and an unfinished payment", async () => {
    const { v, id, order } = await sellable(); const p = pay(order.providerOrderId); await expect(verifyCheckout(v, { orderId: order.orderId, paymentId: p, signature: "0".repeat(64) })).rejects.toThrow(/verify/);
    const cheap = pay(order.providerOrderId, { amount: 100 }); await expect(verifyCheckout(v, { orderId: order.orderId, paymentId: cheap, signature: sign(order.providerOrderId, cheap) })).rejects.toThrow(/amount/); const open = pay(order.providerOrderId, { status: "created" }); await expect(verifyCheckout(v, { orderId: order.orderId, paymentId: open, signature: sign(order.providerOrderId, open) })).rejects.toThrow(/hasn't completed/);
    const other = pay("order_someone_else"); await expect(verifyCheckout(v, { orderId: order.orderId, paymentId: other, signature: sign(order.providerOrderId, other) })).rejects.toThrow(/verify/); expect((await reportHead(v, id)).status).toBe("awaiting_payment");
  });
  it("handles webhooks once, in any order", async () => {
    const { v, id, order } = await sellable(), p = pay(order.providerOrderId), e = { event: "payment.captured", payload: { payment: { entity: payments[p] as never } } }, ev = randomUUID(); await handleWebhook(ev, e); await handleWebhook(ev, e); await handleWebhook(randomUUID(), e); await verifyCheckout(v, { orderId: order.orderId, paymentId: p, signature: sign(order.providerOrderId, p) });
    await handleWebhook(randomUUID(), { event: "payment.failed", payload: { payment: { entity: { ...(payments[p] as object), status: "failed" } as never } } });
    expect(await q("select 1 from payment_transactions where order_id = $1", [order.orderId])).toHaveLength(1); const [o] = await q("select status from payment_orders where id = $1", [order.orderId]); expect(o.status).toBe("paid"); expect((await reportHead(v, id)).status).toBe("analyst_review");
    const raw = JSON.stringify(e); expect(webhookSignatureValid(raw, createHmac("sha256", HOOK).update(raw).digest("hex"))).toBe(true); expect(webhookSignatureValid(raw, "bad")).toBe(false);
  });
  it("recovers a payment nobody reported", async () => { const { v, id, order, u } = await sellable(); expect(await reconcile(order.orderId, u.id)).toMatch(/no successful/); pay(order.providerOrderId); expect(await reconcile(order.orderId, u.id)).toMatch(/applied/); expect((await reportHead(v, id)).status).toBe("analyst_review"); });
});
