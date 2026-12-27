import { ActionForm } from "@/components/admin/form";
import { In, Table, Title } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { formatINR } from "@/lib/domain/money";
import { formatDateTime } from "@/lib/utils";
import { reconcileOrder, refundDecision } from "../actions";
export default async function Page() {
  await requireAdmin();
  const refunds = await q("select f.id, f.reason, f.status, f.decision_note, f.created_at, o.amount_inr, o.receipt_no, pr.email from refunds f join payment_orders o on o.id = f.order_id join profiles pr on pr.id = o.user_id order by (f.status = 'requested') desc, f.created_at desc limit 100");
  const orders = await q("select o.*, pr.email, p.project_name, (select t.failure_reason from payment_transactions t where t.order_id = o.id and t.status = 'failed' order by created_at desc limit 1) as failure, (select t.confirmed_via from payment_transactions t where t.order_id = o.id and t.status = 'captured' limit 1) as via from payment_orders o join profiles pr on pr.id = o.user_id left join reports r on r.id = o.report_id left join properties p on p.id = r.property_id order by o.created_at desc limit 200");
  return <><Title>Orders and refunds</Title><h2 className="mb-3 text-lg">Refunds</h2><Table head={["Customer", "Amount", "Reason", "Decision"]} empty="No refund requests.">{refunds.map((f) => <tr key={f.id}><td className="break-all">{f.email}<span className="block text-sm text-muted">{f.receipt_no}</span></td><td>{formatINR(f.amount_inr)}</td><td className="max-w-xs">{f.reason}</td><td>{f.status === "requested" ? <ActionForm action={refundDecision} hidden={{ refund_id: f.id }} className="flex flex-wrap items-center gap-2"><In name="note" placeholder="Note to customer" aria-label="Note to customer" className="w-44" /><Button size="sm" name="decision" value="approve">Refund {formatINR(f.amount_inr)}</Button><Button size="sm" variant="secondary" name="decision" value="decline">Decline</Button></ActionForm> : <span className="capitalize">{f.status}</span>}</td></tr>)}</Table>
    <h2 className="mb-3 mt-10 text-lg">Orders</h2><Table head={["Date", "Customer", "Property", "Amount", "Status", ""]} empty="No orders yet.">{orders.map((o) => <tr key={o.id}><td className="whitespace-nowrap">{formatDateTime(o.created_at)}</td><td className="break-all">{o.email}</td><td>{o.project_name ?? "Deleted"}</td><td>{formatINR(o.amount_inr)}</td><td><span className="capitalize">{o.status.replace(/_/g, " ")}</span><span className="block text-sm text-muted">{o.provider}{o.via ? `, by ${o.via}` : ""}{o.status === "failed" && o.failure ? `, ${o.failure}` : ""}</span></td><td>{["created", "failed"].includes(o.status) && o.provider === "razorpay" && <ActionForm action={reconcileOrder} hidden={{ order_id: o.id }}><Button size="sm" variant="secondary">Check with Razorpay</Button></ActionForm>}</td></tr>)}</Table></>;
}
