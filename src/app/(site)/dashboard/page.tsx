import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CorrectionButton, DeleteAccount, ProfileForm, RefundButton, TestimonialButton } from "@/components/dashboard/actions";
import { ResultStrand } from "@/components/result-strand";
import { samplePicture } from "@/lib/demo/pictures";
import { isDemo } from "@/lib/env";
import { Button } from "@/components/ui/button";
import { viewer } from "@/lib/auth";
import { asCustomer, q } from "@/lib/db";
import { isPaid, REPORT_STATUSES, type ReportStatus } from "@/lib/domain/lifecycle";
import { formatINR } from "@/lib/domain/money";
import type { Preliminary } from "@/lib/domain/report";
import { formatDate } from "@/lib/utils";
export const metadata: Metadata = { title: "My reports", robots: { index: false } };
const ORDER: Record<string, string> = { created: "Not completed", failed: "Failed", paid: "Paid", refund_requested: "Refund under review", refunded: "Refunded" };
export default async function Page() {
  const v = await viewer(); if (!v.user) redirect("/sign-in");
  const { rows, orders, me } = await asCustomer(v, async (t) => ({
    rows: await t("select r.id, r.status, r.current_version, r.preliminary, s.id as session_id, s.last_active_at, p.project_name, p.city, (select display from property_answers a where a.session_id = s.id and a.question_key = 'project') as draft_name from analysis_sessions s join reports r on r.session_id = s.id left join properties p on p.id = r.property_id order by s.last_active_at desc"),
    orders: await t("select o.id, o.amount_inr, o.status, o.receipt_no, o.paid_at, o.created_at, p.project_name, f.status as refund_status, f.decision_note from payment_orders o left join reports r on r.id = o.report_id left join properties p on p.id = r.property_id left join refunds f on f.order_id = o.id order by o.created_at desc"),
    me: (await t("select full_name, city, marketing_consent, deletion_requested_at from profiles where id = $1", [v.userId]))[0],
  }));
  const shared = new Set((await q("select report_id from testimonials where user_id = $1", [v.userId])).map((x) => x.report_id));
  return (
    <div className="wrap py-10 sm:py-14"><div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-5xl sm:text-7xl">My reports</h1><p className="mt-2 text-muted">{v.user.email}</p></div><Button asChild><Link href="/analyse?new=1">Analyse another property</Link></Button></div>
      {rows.length ? <ul className="mt-8 space-y-4">{rows.map((r) => {
        const st = r.status as ReportStatus, name = r.project_name ?? r.draft_name ?? "Unnamed property", open = isPaid(st) && r.current_version > 0, pre = r.preliminary as Preliminary | null, pic = samplePicture(name, isDemo());
        return <li key={r.id} className="panel panel-lift grid items-center gap-x-8 gap-y-4 rounded-xl p-5 sm:p-7 lg:grid-cols-[1fr_230px_auto]" data-testid="report-row"><div className="flex items-center gap-5">{pic && <Image src={pic.src} alt="" placeholder="blur" sizes="130px" className="hidden h-24 w-32 shrink-0 rounded-xl object-cover sm:block" />}<div><h2 className="text-2xl sm:text-3xl">{name}</h2><p className="text-muted">{r.city ? `${r.city}. ` : ""}{REPORT_STATUSES[st]}. Last active {formatDate(r.last_active_at)}.</p>{open && <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">{st === "delivered" && <CorrectionButton reportId={r.id} name={name} />}{st === "delivered" && !shared.has(r.id) && <TestimonialButton reportId={r.id} city={r.city ?? ""} />}</p>}</div></div>
          <div>{pre && <><ResultStrand items={pre.strip} wave={150} width={3.5} className="h-16 w-full" /><p className="mt-1 text-sm text-muted">{pre.coverage.covered} of {pre.coverage.total} records found</p></>}</div>
          <div className="flex flex-wrap gap-2">{st === "draft" ? <Button asChild variant="secondary"><Link href={`/analyse?session=${r.session_id}`}>Resume</Link></Button> : open ? <><Button asChild><Link href={`/report/${r.id}`}>Open report</Link></Button><Button asChild variant="secondary"><a href={`/api/reports/${r.id}/pdf`}>PDF</a></Button></> : st === "refunded" ? null : <Button asChild variant="secondary"><Link href={isPaid(st) ? `/report/${r.id}` : `/analysis/${r.id}`}>{pre ? "View assessment" : "View progress"}</Link></Button>}</div></li>; })}</ul>
        : <div className="panel mt-8 p-8"><h2 className="text-xl">No properties yet</h2><p className="mt-2 text-muted">Start a free assessment and it will be saved here.</p></div>}
      {orders.length > 0 && <section className="mt-14"><h2 className="text-3xl">Payments</h2><div className="panel mt-4 overflow-x-auto"><table className="w-full min-w-[640px] text-left"><thead><tr className="border-b border-line text-sm text-muted"><th className="px-5 py-3">Property</th><th className="py-3">Amount</th><th className="py-3">Status</th><th className="py-3">Receipt</th><th className="px-5 py-3"><span className="sr-only">Actions</span></th></tr></thead><tbody>{orders.map((o) => <tr key={o.id} className="border-b border-line last:border-0"><td className="px-5 py-3 font-semibold">{o.project_name ?? "Deleted property"}</td><td>{formatINR(o.amount_inr)}</td><td>{ORDER[o.status]}{o.refund_status === "declined" && <span className="block text-sm text-muted">Refund declined{o.decision_note ? `: ${o.decision_note}` : ""}</span>}</td><td>{o.paid_at ? <Link className="link" href={`/receipt/${o.id}`}>{o.receipt_no}</Link> : "None"}</td><td className="px-5 text-right">{o.status === "paid" && o.refund_status !== "declined" && <RefundButton orderId={o.id} />}</td></tr>)}</tbody></table></div></section>}
      <section className="mt-14 grid gap-10 lg:grid-cols-2"><div><h2 className="mb-4 text-2xl">Your details</h2><ProfileForm initial={{ fullName: me.full_name ?? "", city: me.city ?? "", marketing: me.marketing_consent }} /></div><div><h2 className="mb-2 text-2xl">Help and data</h2><p className="mb-4 text-muted">Questions about a report or payment? <Link href="/contact" className="link">Contact support</Link>.</p><DeleteAccount requested={!!me.deletion_requested_at} /></div></section></div>
  );
}
