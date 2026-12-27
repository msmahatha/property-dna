import { Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ResearchProgress } from "@/components/analysis/research-progress";
import { ResultStrand } from "@/components/result-strand";
import { jobRows } from "@/components/analysis/steps";
import { Count } from "@/components/count";
import { Trace } from "@/components/trace";
import { StageTop } from "@/components/stage-picture";
import { samplePicture } from "@/lib/demo/pictures";
import { SeverityLabel, ToneLabel } from "@/components/tone";
import { Button } from "@/components/ui/button";
import { viewer } from "@/lib/auth";
import { formatINR, formatShort } from "@/lib/domain/money";
import { isPaid } from "@/lib/domain/lifecycle";
import { AREA_BASES, OBJECTIVES, PROPERTY_STATUSES, PROPERTY_TYPES } from "@/lib/domain/types";
import { AppError, uuid } from "@/lib/http";
import { isDemo } from "@/lib/env";
import { reportHead, turnaroundHours } from "@/lib/services/reports";
import { completePlan } from "@/lib/services/payments";
import { activeProvider } from "@/lib/payments/provider";
export const metadata: Metadata = { title: "Preliminary assessment", robots: { index: false } };

const UNLOCKS = ["Supporting evidence for each finding", "Comparable property analysis", "Detailed financial calculations", "Developer track record", "Full risk explanations", "Negotiation strategy", "Investment scenarios", "Personalised recommendations", "Complete downloadable report"];

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fresh?: string; next?: string }> }) {
  const v = await viewer(), id = uuid.safeParse((await params).id);
  if (!id.success) notFound();
  const h = await reportHead(v, id.data).catch((e) => { if (e instanceof AppError) notFound(); throw e; });
  if (h.status === "draft") redirect(`/analyse?session=${h.sessionId}`);
  // Straight after the questions, the steps are shown first even if they have already finished.
  const { fresh, next } = await searchParams;
  if (!h.preliminary || fresh) return <ResearchProgress id={h.id} initial={h.jobs} done={!!h.preliminary} pay={fresh === "pay"} />;
  const r = h.preliminary, p = r.property, plan = await completePlan(), hours = await turnaroundHours();
  // Someone who asked for the report goes straight to payment, but only when there is enough evidence to sell one.
  if (next === "pay" && h.canPurchase && plan && activeProvider() && !isPaid(h.status) && h.status !== "refunded") redirect(`/checkout/${h.id}`);
  if (next) redirect(`/analysis/${h.id}`);
  const instant = h.jobs.every((j) => j.status === "completed"), manual = h.jobs.filter((j) => j.status === "needs_analyst");
  const pic = samplePicture(p.projectName, isDemo() && instant);
  return (
    <>
    <div className="edge pt-4"><header className="stage px-5 pb-7 pt-7 sm:px-9 sm:pb-9 sm:pt-10">
      <StageTop pic={pic}>
      {isDemo() && instant && <p className="mb-5 text-[0.95rem] font-medium text-attention" data-testid="demo-indicator">Sample property. The developer and every record here are fictional.</p>}
      <div className="flex flex-wrap items-end justify-between gap-x-14 gap-y-8"><div className="max-w-2xl"><p className="text-lg font-medium text-good">Your preliminary property assessment is ready.</p>
      <h1 className="mt-3 text-[3.2rem] leading-[0.95] sm:text-[5rem]">{p.projectName}</h1>
      <p className="mt-4 text-lg text-muted">{PROPERTY_TYPES[p.type]} at {[p.location.sector, p.location.locality, p.location.city].filter(Boolean).join(", ")}</p></div>
        <p className="max-w-[17rem] text-muted"><span className="mb-2 block text-7xl figure leading-[0.8]  text-white"><Count to={r.coverage.covered} /><span className="text-4xl tracking-[-0.03em] text-muted"> of {r.coverage.total}</span></span>checks have evidence. A missing record is a gap, not a problem.</p></div>
      </StageTop>
      <ResultStrand items={r.strip} dark wave={316} width={6.5} className="mb-6 mt-9 h-36 w-full sm:h-44" />
      <h2 className="sr-only">What we could find</h2>
      <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">{r.rows.map((x) => <li key={x.key} className="flex justify-between gap-4 border-t border-line py-3 sm:block sm:pb-5"><span className="font-semibold">{x.title}</span><ToneLabel tone={x.tone} className="sm:mt-1 sm:flex">{x.label}</ToneLabel></li>)}</ul>
    </header></div>
    <div className="wrap pb-14 pt-10">
      {r.warnings.length > 0 && <section aria-labelledby="warn" className="mb-12 overflow-hidden rounded-lg border border-critical bg-white"><h2 id="warn" className="border-b border-critical px-5 pb-5 pt-6 text-3xl text-critical sm:px-8 sm:text-4xl">Know this before you pay anyone</h2><ul className="divide-y divide-line px-5 sm:px-8">{r.warnings.map((w) => <li key={w.title} className="grid gap-x-12 gap-y-2 py-6 md:grid-cols-[1fr_1.3fr]"><div><SeverityLabel severity={w.severity} /><h3 className="mt-1 text-2xl leading-tight">{w.title}</h3></div><div><p className="max-w-[60ch] text-lg">{w.description}</p>{w.action && <p className="mt-1.5 max-w-[70ch] font-semibold">{w.action}</p>}<p className="mt-1.5 text-sm text-muted">{w.userProvided ? "Based on your own answer, not independently confirmed." : `Source: ${w.sourceName}`}</p></div></li>)}</ul></section>}

      <div className="grid gap-8 lg:grid-cols-[1fr_400px] lg:gap-14">
        <div className="space-y-12">
          <section className="rise"><h2 className="text-3xl sm:text-4xl">First observations</h2><ul className="mt-5 max-w-[62ch] border-t border-line text-lg [&>li]:border-b [&>li]:border-line [&>li]:py-3.5">{r.observations.map((o) => <li key={o}>{o}</li>)}</ul></section>
          {r.missing.length > 0 && <section className="rise"><h2 className="text-3xl sm:text-4xl">What we don&apos;t know yet</h2><ul className="mt-5 max-w-[62ch] border-t border-line text-muted [&>li]:border-b [&>li]:border-line [&>li]:py-3">{r.missing.map((o) => <li key={o}>{o}</li>)}</ul></section>}
          <section className="rise"><h2 className="mb-5 text-3xl sm:text-4xl">Your property</h2><dl className="border-t border-line">{([["Offered price", p.totalPrice ? formatShort(p.totalPrice) : "Not worked out"], ["Quoted as", p.quotedAs], ["Size", `${p.area.display}, ${AREA_BASES[p.area.basis].toLowerCase()}`], ["Status", PROPERTY_STATUSES[p.status]], ["Purpose", OBJECTIVES[p.objective]], ["Developer", p.developerName ?? { unknown: "Unknown", individual: "Individual seller", na: "Not applicable", named: "" }[p.developerKind]]] as const).map(([k, x]) => <div key={k} className="flex justify-between gap-4 border-b border-line py-3"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{x}</dd></div>)}</dl></section>
          <section className="rise"><h2 className="text-3xl sm:text-4xl">How we researched this</h2><Trace className="mt-3" working={false} title={`See all ${h.jobs.length} steps`} rows={jobRows(h.jobs)} /></section>
        </div>

        <aside className="lg:sticky lg:top-28 lg:self-start">
          {isPaid(h.status) ? <div className="panel p-6"><h2 className="text-xl">You own the full report</h2><Button asChild size="lg" className="mt-4 w-full"><Link href={`/report/${h.id}`}>Open report</Link></Button></div>
            : h.canPurchase && plan ? (
              <div className="on-navy rounded-lg bg-green-dark p-6 text-white sm:p-8" data-testid="paywall"><h2 className="text-3xl text-white">Understand the complete picture before you invest.</h2>{p.totalPrice && <p className="mt-5 border-y border-white/25 py-4 text-lg"><span className="figure text-4xl leading-none">{formatINR(plan.amount_inr)}</span> to check a {formatShort(p.totalPrice)} decision.</p>}<p className="mt-4 text-[#CDEBDD]">Get the detailed evidence, pricing comparisons, potential additional expenses and personalised recommendations behind your property assessment.</p>
                <ul className="mt-5 space-y-2">{UNLOCKS.map((u) => <li key={u} className="flex gap-2.5"><Lock size={16} className="mt-1.5 shrink-0 text-[#5FD6A8]" aria-hidden />{u}</li>)}</ul>
                {activeProvider() ? <Button asChild size="lg" variant="onNavy" className="mt-6 w-full"><Link href={`/checkout/${h.id}`}>Unlock complete report, {formatINR(plan.amount_inr)}</Link></Button> : <p className="mt-6 font-semibold">Payments aren&apos;t open yet. Your assessment is saved.</p>}
                <ul className="mt-5 list-disc space-y-1 pl-5 text-[#CDEBDD]"><li>One-time payment, no subscription</li><li>Secure checkout</li><li>Downloadable PDF</li><li>{instant ? "Ready as soon as payment is confirmed" : hours ? `An analyst reviews it first, usually within ${hours} hours` : "An analyst reviews it first. We'll email you when it's ready"}</li></ul></div>
            ) : (
              <div className="panel p-6 sm:p-7" data-testid="not-for-sale"><h2 className="text-xl">We&apos;re not selling you this report yet</h2><p className="mt-3">{r.blockedReason}</p>{manual.length > 0 && <p className="mt-3 text-muted">An analyst has been asked to check the sources that can&apos;t be read automatically.</p>}
                {v.user ? <p className="mt-4 font-semibold">We&apos;ll email {v.user.email} if that changes.</p> : <><p className="mt-4">Sign in and we&apos;ll email you if that changes.</p><Button asChild className="mt-4 w-full"><Link href={`/sign-in?next=/analysis/${h.id}`}>Sign in to be told</Link></Button></>}
                <Button asChild variant="secondary" className="mt-3 w-full"><Link href="/analyse?new=1">Analyse another property</Link></Button></div>)}
        </aside>
      </div>
    </div>
    </>
  );
}
