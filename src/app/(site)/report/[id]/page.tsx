import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Assistant } from "@/components/report/assistant";
import { ReportView } from "@/components/report/report-view";
import { QuietPage } from "@/components/quiet-page";
import { Button } from "@/components/ui/button";
import { viewer } from "@/lib/auth";
import { isPaid, REPORT_STATUSES } from "@/lib/domain/lifecycle";
import { q } from "@/lib/db";
import { env, isDemo } from "@/lib/env";
import { AppError, uuid } from "@/lib/http";
import { paidReport, reportHead } from "@/lib/services/reports";
export const metadata: Metadata = { title: "Property DNA report", robots: { index: false } };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ paid?: string }> }) {
  const id = uuid.safeParse((await params).id); if (!id.success) notFound();
  const v = await viewer(); if (!v.user) redirect(`/sign-in?next=/report/${id.data}`);
  const h = await reportHead(v, id.data).catch((e) => { if (e instanceof AppError) notFound(); throw e; });
  const r = await paidReport(v, h.id), paid = (await searchParams).paid === "1";
  if (!r) {
    if (!isPaid(h.status)) redirect(h.status === "refunded" ? "/dashboard" : `/analysis/${h.id}`);
    return <QuietPage><h1 className="text-4xl sm:text-5xl">Payment received</h1><p className="mt-4 text-lg">Your report on {h.projectName} is with an analyst. Current step: {REPORT_STATUSES[h.status].toLowerCase()}.</p><p className="mt-2 text-muted">We&apos;ll email {v.user.email} when it&apos;s ready. An analyst checks the evidence before we publish it.</p><Button asChild className="mt-6"><Link href="/dashboard">Go to my reports</Link></Button></QuietPage>;
  }
  const msgs = await q("select sender, body, meta from chat_messages where session_id = $1 and channel = 'report' order by seq limit 200", [h.sessionId]);
  const p = r.content.property, key = env().GOOGLE_MAPS_EMBED_KEY;
  // Fictional places are never sent to a real map.
  const mapUrl = key && !isDemo() ? `https://www.google.com/maps/embed/v1/place?key=${key}&q=${encodeURIComponent([p.location.locality, p.location.city, p.location.state].join(", "))}` : null;
  return <><ReportView report={r.content} reviewed={r.reviewed} version={r.version} publishedAt={r.publishedAt} mapUrl={mapUrl} actions={<Button asChild variant="mint"><a href={`/api/reports/${h.id}/pdf`}>Download PDF</a></Button>}
    note={<>{paid && <p role="status" className="mb-3 font-medium text-good">Payment confirmed. Your report is unlocked.</p>}{h.status === "correction_requested" && <p className="mb-3 w-fit rounded-lg bg-white/14 px-4 py-1.5 font-semibold">An analyst is checking your correction. This is still the earlier version.</p>}{r.content.meta.isDemo && <p className="mb-5 text-[0.95rem] font-medium text-attention">Demo report. The property, developer and records are fictional.</p>}</>} />
    <Assistant id={h.id} initial={msgs.map((m) => ({ sender: m.sender, body: m.body, sections: m.meta.sections }))} /></>;
}
