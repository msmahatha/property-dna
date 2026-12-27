import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/logo";
import { PrintButton } from "@/components/print-button";
import { viewer } from "@/lib/auth";
import { asCustomer } from "@/lib/db";
import { formatINR } from "@/lib/domain/money";
import { uuid } from "@/lib/http";
import { formatDate } from "@/lib/utils";
export const metadata: Metadata = { title: "Receipt", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = uuid.safeParse((await params).id), v = await viewer(); if (!id.success || !v.user) notFound();
  const [o] = await asCustomer(v, (t) => t("select o.*, p.project_name from payment_orders o left join reports r on r.id = o.report_id left join properties p on p.id = r.property_id where o.id = $1 and o.paid_at is not null", [id.data]));
  if (!o) notFound();
  return <div className="wrap max-w-xl py-12"><div className="panel p-8"><Logo /><h1 className="mt-6 text-3xl">Payment receipt</h1>{o.provider === "simulated" && <p className="mt-3 rounded-xl bg-[#fdf0dc] px-4 py-3 font-semibold text-[#7a3a05]">Simulated in demo mode. No money was paid.</p>}<dl className="mt-6">{([["Receipt number", o.receipt_no], ["Date", formatDate(o.paid_at)], ["Paid by", v.user.email], ["For", `Property DNA report${o.project_name ? `, ${o.project_name}` : ""}`], ["Amount", formatINR(o.amount_inr)], ["Status", o.status === "refunded" ? "Refunded" : "Paid"]] as const).map(([k, x]) => <div key={k} className="flex justify-between gap-6 border-b border-line py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{x}</dd></div>)}</dl><p className="mt-5 text-sm text-muted">This is a payment receipt, not a tax invoice.</p></div><PrintButton /></div>;
}
