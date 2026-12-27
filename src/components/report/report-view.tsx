import { ExternalLink } from "lucide-react";
import { formatINR, formatRate, formatShort } from "@/lib/domain/money";
import type { CheckState, ReportContent } from "@/lib/domain/report";
import { OUTCOMES } from "@/lib/domain/scoring";
import { OBJECTIVES, PROPERTY_STATUSES, PROPERTY_TYPES, type Category, type Finding } from "@/lib/domain/types";
import { cn, formatDate } from "@/lib/utils";
import { CoverageList } from "../coverage-list";
import { ResultStrand } from "../result-strand";
import { Grow } from "../grow";
import { Count } from "../count";
import { samplePicture } from "@/lib/demo/pictures";
import { StageTop } from "../stage-picture";
import { SeverityLabel, ToneLabel, Verified } from "../tone";
import { PriceChart } from "./charts";
import { SectionNav } from "./section-nav";
import { CostCalculator, LoanAndRent, ScenarioExplorer } from "./calculators";

export const SECTIONS = [["summary", "Summary"], ["score", "Score"], ["developer", "Developer"], ["legal", "Legal and regulatory"], ["financial", "Price and costs"], ["location", "Location"], ["construction", "Construction"], ["investment", "Investment"], ["risks", "Hidden risks"], ["negotiation", "Negotiation"], ["final", "Final assessment"], ["sources", "Sources"]] as const;

const STATE: Record<CheckState, string> = { verified: "Verified", partial: "Partly verified", conflicting: "Conflicting records", user_provided: "Your answer only", unavailable: "Unavailable", professional: "Needs a lawyer", not_applicable: "Not applicable" };
const STAGE = { proposed: "Proposed only", approved: "Approved, not built", under_construction: "Under construction", operational: "Open now" };

const Section = ({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) => (
  <section id={id} className="scroll-mt-36 lg:scroll-mt-28"><h2 className="text-[2.6rem] sm:text-[3.4rem]">{title}</h2>{intro && <p className="mt-3 max-w-[60ch] text-lg text-muted">{intro}</p>}<div className="mt-6 space-y-6">{children}</div></section>
);
const Source = ({ f }: { f: Finding }) => <span className="text-sm text-muted">{f.sourceUrl ? <a href={f.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="link inline-flex items-center gap-1 font-medium">{f.sourceName}<ExternalLink size={13} aria-hidden /><span className="sr-only"> (opens in a new tab)</span></a> : f.sourceName}, checked {formatDate(f.retrievedAt)}</span>;

function Findings({ report, category }: { report: ReportContent; category: Category }) {
  const list = report.findings.filter((f) => f.category === category && f.status !== "not_applicable");
  if (!list.length) return <p className="panel p-5 text-muted">We found no records here. That is a gap in the evidence, not a clean result.</p>;
  return (
    <ul className="rise panel divide-y divide-line">{list.map((f) => (
      <li key={f.id} className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1"><h3 className="max-w-[46ch] text-lg">{f.title}</h3><span className="flex items-center gap-3">{f.polarity === "concern" ? <SeverityLabel severity={f.severity} /> : f.polarity === "positive" ? <ToneLabel tone="good" className="text-sm">Positive</ToneLabel> : null}<Verified status={f.status} /></span></div>
        <p className="mt-1.5 max-w-[68ch] text-muted">{f.description}</p>
        {f.claimType === "allegation" && <p className="mt-1.5 text-sm font-semibold text-attention">This is an allegation. No authority has confirmed it.</p>}
        {f.metrics.infrastructureStage && <p className="mt-1.5 text-sm font-semibold">{STAGE[f.metrics.infrastructureStage]}</p>}
        <details className="mt-2"><summary className="inline-block text-sm font-semibold text-blue-dark">Evidence</summary><p className="mt-1.5 max-w-[68ch] text-sm">{f.evidence}</p><Source f={f} /></details>
      </li>))}
    </ul>
  );
}
const Facts = ({ rows }: { rows: [string, React.ReactNode][] }) => <dl className="grid gap-x-8 sm:grid-cols-2">{rows.map(([k, val]) => <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5"><dt className="text-muted">{k}</dt><dd className="text-right font-semibold">{val}</dd></div>)}</dl>;
const List = ({ items }: { items: string[] }) => <ul className="max-w-[68ch] list-disc space-y-1.5 pl-5 marker:text-control">{items.map((x) => <li key={x}>{x}</li>)}</ul>;

export function ReportView({ report: r, reviewed, version, publishedAt, mapUrl, actions, note }: { report: ReportContent; reviewed: boolean; version?: number; publishedAt?: string; mapUrl?: string | null; actions?: React.ReactNode; note?: React.ReactNode }) {
  const pic = samplePicture(r.property.projectName, r.meta.isDemo);
  const p = r.property, s = r.score, b = r.price.benchmark, n = r.negotiation;
  const tone = s.outcome === "favourable" ? "good" : s.outcome === "high_risk" ? "critical" : s.outcome === "insufficient" ? "unknown" : "attention";
  const strip = r.coverage.checks.filter((c) => c.state !== "not_applicable").map((c) => ({ label: c.label, tone: c.tone, category: c.category, covered: ["verified", "partial", "conflicting"].includes(c.state) }));
  const builder = (r.costs?.lines ?? []).filter((l) => l.group === "builder" && l.amount !== null).map((l) => ({ key: l.key, label: l.label, amount: l.amount! }));
  return (
    <>
      <div className="edge pt-4"><header className="stage px-5 pb-6 pt-7 sm:px-9 sm:pb-8 sm:pt-10">
        <StageTop pic={pic}>
        {note}
        <div className="flex flex-wrap items-end justify-between gap-x-14 gap-y-10">
          <div className="max-w-2xl"><h1 className="text-[3.2rem] leading-[0.95] sm:text-[5rem]">{p.projectName}</h1><p className="mt-5 max-w-[44ch] text-lg text-muted">{PROPERTY_TYPES[p.type]} at {[p.location.sector, p.location.locality, p.location.city].filter(Boolean).join(", ")}{p.developerName ? `, by ${p.developerName}` : ""}</p>
            {actions && <div className="mt-6 flex flex-wrap gap-3 print:hidden">{actions}</div>}</div>
          <div className="max-w-sm">
            <p className={cn("figure text-[2.6rem] leading-none sm:text-5xl", { good: "text-good", attention: "text-attention", critical: "text-critical", unknown: "text-muted" }[tone])}>{OUTCOMES[s.outcome]}</p>
            <p className="mt-4 text-lg leading-snug">{s.outcomeReason}</p>{s.cap && <p className="mt-2 font-semibold text-critical">Held at {s.cap.limit}. {s.cap.reason}.</p>}
            <p className="mt-5 flex items-baseline gap-3 border-t border-line pt-4">{s.overall !== null && <span className="figure text-5xl leading-none"><Count to={s.overall} /></span>}<span className="text-muted">{s.overall === null ? "Property DNA score not calculated" : "out of 100, Property DNA score"}</span></p>
          </div>
        </div>
        </StageTop>
        <ResultStrand items={strip} dark wave={316} width={6.5} className="mb-3 mt-10 h-36 w-full sm:h-44" />
        <CoverageList items={strip} premium={r.price.premium} />
      </header></div>

      <div className="wrap grid gap-10 py-14 lg:grid-cols-[210px_1fr] lg:gap-16">
        <nav aria-label="Report sections" className="sticky top-[72px] z-20 -mx-5 min-w-0 bg-page px-5 pt-3 print:hidden sm:-mx-8 sm:px-8 lg:top-28 lg:z-0 lg:mx-0 lg:self-start lg:bg-none lg:bg-transparent lg:px-0 lg:pt-0"><SectionNav sections={SECTIONS} /></nav>
        <div className="min-w-0 space-y-20">
          <Section id="summary" title="Summary">
            <p className="max-w-[56ch] text-xl leading-relaxed">{r.summary}</p>
            <dl className="grid gap-x-10 gap-y-6 border-t border-navy pt-6 sm:grid-cols-[1fr_1.6fr_1fr]">{([["Offered price", p.totalPrice ? formatShort(p.totalPrice) : "Not confirmed"], ["Similar properties", r.price.marketLow ? `${formatShort(r.price.marketLow)} to ${formatShort(r.price.marketHigh!).replace("₹", "")}` : "Not enough data"], ["Total with all costs", r.costs ? formatShort(r.costs.total) : "Not worked out"]] as const).map(([k, x]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="mt-1 text-[2rem] figure leading-tight  text-navy">{x}</dd></div>)}</dl>
            <Facts rows={[
              ["Your purpose", OBJECTIVES[p.objective]], ["Status", PROPERTY_STATUSES[p.status]], ["Research coverage", `${r.coverage.covered} of ${r.coverage.total} checks`],
              ["Records checked", r.meta.researchedTo ? `${formatDate(r.meta.researchedFrom!)}${r.meta.researchedFrom!.slice(0, 10) !== r.meta.researchedTo.slice(0, 10) ? ` to ${formatDate(r.meta.researchedTo)}` : ""}` : "None yet"],
              ["Reviewed by an analyst", reviewed ? "Yes" : "No"], ...(version ? [["Version", `${version}${publishedAt ? `, ${formatDate(publishedAt)}` : ""}`] as [string, string]] : []),
            ]} />
            <div className="grid gap-10 md:grid-cols-2">
              <div className="rise border-t-2 border-good pt-5"><h3 className="mb-3 text-xl">Strengths</h3>{r.strengths.length ? <List items={r.strengths} /> : <p className="text-muted">None evidenced yet.</p>}</div>
              <div className="rise border-t-2 border-attention pt-5"><h3 className="mb-3 text-xl">Concerns</h3>{r.concerns.length ? <List items={r.concerns} /> : <p className="text-muted">None documented.</p>}</div>
            </div>
            <div className="rise border-t-2 border-navy pt-5"><h3 className="mb-3 text-xl">What to do next</h3><List items={r.nextSteps} /></div>
          </Section>

          <Section id="score" title="Property DNA score" intro={`Scores come from fixed rules applied to the evidence, never from an AI. Evidence supports ${s.scoredWeight}% of the weighting.`}>
            <ul className="panel divide-y divide-line">{s.categories.map((c) => (
              <li key={c.category} className="p-5">
                <div className="grid items-center gap-x-6 gap-y-2 sm:grid-cols-[1fr_240px_56px]"><h3 className="text-lg">{c.label} <span className="font-medium text-muted">{c.weight}% of score</span></h3>{c.score !== null ? <div className="h-1.5 rounded-full bg-line"><Grow className="h-full rounded-full bg-blue" style={{ width: `${c.score}%` }} /></div> : <span className="text-muted">Not scored</span>}<span className="text-3xl figure leading-none  text-navy sm:text-right">{c.score ?? ""}</span></div>
                <p className="mt-1.5 max-w-[68ch] text-muted">{c.explanation}</p>
                <details className="mt-1.5"><summary className="inline-block text-sm font-semibold text-blue-dark">How this is calculated</summary><p className="mt-1.5 max-w-[68ch] text-sm">{c.method} Confidence is {c.confidence}, with {c.findingIds.length} {c.findingIds.length === 1 ? "finding" : "findings"} used.</p></details>
              </li>))}
            </ul>
          </Section>

          <Section id="developer" title="Developer DNA"><Findings report={r} category="developer" /></Section>

          <Section id="legal" title="Legal and regulatory DNA" intro="Public-record research can't establish clear title. Have a property lawyer review the documents before you sign.">
            <div className="panel overflow-x-auto"><table className="w-full text-left"><thead className="sr-only"><tr><th>Check</th><th>Result</th></tr></thead><tbody>
              {r.coverage.checks.filter((c) => c.category === "legal").map((c) => <tr key={c.key} className="border-b border-line last:border-0"><th scope="row" className="px-5 py-3 font-semibold">{c.label}</th><td className="px-5 py-3 "><ToneLabel tone={c.state === "not_applicable" ? "unknown" : c.tone}>{STATE[c.state]}{c.tone === "critical" || (c.tone === "attention" && c.state !== "conflicting") ? ", with a concern" : ""}</ToneLabel></td></tr>)}
            </tbody></table></div>
            <Findings report={r} category="legal" />
          </Section>

          <Section id="financial" title="Price and costs">
            <Facts rows={[["Quoted price", p.totalPrice ? formatINR(p.totalPrice) : "Not confirmed"], [`Rate on ${r.price.rateBasis.toLowerCase()}`, r.price.ratePerSqft ? formatRate(r.price.ratePerSqft) : "Not known"], ["Rate on carpet area", r.price.carpetRate ? formatRate(r.price.carpetRate) : "Carpet area not known"], ["Difference from median", r.price.premium !== null ? `${Math.abs(r.price.premium).toFixed(1)}% ${r.price.premium >= 0 ? "above" : "below"}` : "Not enough data"]]} />
            {b && p.totalPrice ? (
              <div className="rise panel p-5 sm:p-6"><h3 className="text-xl">How your price compares</h3><p className="mb-3 mt-1 max-w-[65ch] text-muted">Compared with {b.count} {b.kind === "asking" ? "asking prices, which are often higher than final sale prices" : "registered sales, which are actual transactions"}, on {b.basis === "carpet" ? "carpet" : b.basis === "plot" ? "plot" : b.basis.replace(/_/g, " ")} area.</p>
                <PriceChart price={r.price} offered={b.basis === "carpet" ? r.price.carpetRate! : r.price.ratePerSqft!} />
                {r.price.excluded > 0 && <p className="mt-2 text-sm text-muted">{r.price.excluded} other comparables were left out because they use a different area definition.</p>}
              </div>) : <p className="panel p-5 text-muted">A fair comparison needs at least three prices on the same area basis as yours. We don&apos;t have them, so we won&apos;t guess.</p>}
            {r.price.comparables.length > 0 && <details className="panel p-5"><summary className="font-semibold text-blue-dark">See all {r.price.comparables.length} comparables</summary><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b border-line text-muted"><th className="py-2 pr-3">Property</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Area basis</th><th className="py-2 pr-3 text-right">Per sq ft</th><th className="py-2 text-right">Date</th></tr></thead><tbody>{r.price.comparables.map((c) => <tr key={c.id} className="border-b border-line last:border-0"><td className="py-2 pr-3">{c.label}</td><td className="py-2 pr-3">{c.kind === "asking" ? "Asking price" : "Registered sale"}</td><td className="py-2 pr-3">{c.areaBasis.replace(/_/g, " ")}</td><td className="py-2 pr-3 text-right">{formatINR(c.ratePerSqft)}</td><td className="py-2 text-right">{formatDate(c.observedOn)}</td></tr>)}</tbody></table></div></details>}
            {r.costs && <div className="rise panel p-5 sm:p-6"><h3 className="text-xl">What it could cost in all</h3>
              {p.totalPrice && r.costs.total > p.totalPrice && (() => { const extra = r.costs.total - p.totalPrice, pct = (p.totalPrice / r.costs.total) * 100; return <div className="mb-6 mt-4"><Grow aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full"><span className="bg-blue" style={{ width: `${pct}%` }} /><span className="flex-1 bg-green" /></Grow><div className="mt-2 flex justify-between gap-6"><p><span className="block text-2xl figure text-blue-dark">{formatShort(p.totalPrice)}</span><span className="text-muted">Quoted price</span></p><p className="text-right"><span className="block text-2xl figure text-green">{formatShort(extra)}</span><span className="text-muted">Taxes and charges on top</span></p></div></div>; })()}
              <table className="mt-3 w-full text-left"><tbody>{r.costs.lines.map((l) => <tr key={l.key} className="border-b border-line align-top"><th scope="row" className="py-3 pr-4 font-semibold">{l.label}<span className="block text-sm font-normal text-muted">{l.basis}</span></th><td className="py-3 text-right">{l.amount === null ? "Not known" : formatINR(l.amount)}</td></tr>)}</tbody>
                <tfoot><tr><th scope="row" className="pt-4 text-lg">Estimated total</th><td className="pt-4 text-right text-lg font-semibold">{formatINR(r.costs.total)}</td></tr></tfoot></table>
              {r.costs.notes.map((x) => <p key={x} className="mt-2 max-w-[68ch] text-sm text-muted">{x}</p>)}</div>}
            {p.totalPrice && <CostCalculator report={r} assumedCharges={builder} />}
          </Section>

          <Section id="location" title="Location DNA" intro="Planned infrastructure is labelled by stage. Give proposed projects no value when you decide on price.">
            {mapUrl ? <iframe src={mapUrl} title={`Map of ${p.location.locality}`} className="h-80 w-full rounded-xl border border-line print:hidden" loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /> : null}
            <Findings report={r} category="location" />
          </Section>
          <Section id="construction" title="Construction and delivery"><Findings report={r} category="construction" /></Section>

          <Section id="investment" title="Investment DNA">
            <Facts rows={[["Estimated rent", r.investment.monthlyRent ? `${formatINR(r.investment.monthlyRent)} a month` : "No evidence"], ["Gross rental yield", r.investment.grossYield !== null ? `${r.investment.grossYield.toFixed(1)}%` : "Not calculated"], ["Net rental yield", r.investment.netYield !== null ? `${r.investment.netYield.toFixed(1)}%` : "Not calculated"], ["Past price growth", r.investment.historicalPct !== null ? `${r.investment.historicalPct}% a year` : "No evidence"]]} />
            <div><h3 className="mb-2 text-lg">Assumptions used</h3><List items={r.investment.assumptions.map((a) => `${a.label}: ${a.value}`)} /></div>
            {p.totalPrice && <><ScenarioExplorer report={r} /><LoanAndRent report={r} /></>}
            <Findings report={r} category="investment" /><Findings report={r} category="liquidity" />
          </Section>

          <Section id="risks" title="Hidden risks">
            {r.risks.length ? <ul className="space-y-4">{r.risks.map((f) => (
              <li key={f.id} className="rise panel p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><SeverityLabel severity={f.severity} /><Verified status={f.status} /></div>
                <h3 className="mt-2 text-2xl">{f.title}</h3><p className="mt-1 max-w-[68ch] text-muted">{f.description}</p>
                {f.claimType === "allegation" && <p className="mt-2 text-sm font-semibold text-attention">This is an allegation. No authority has confirmed it.</p>}
                <dl className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-[130px_1fr]"><dt className="font-semibold">Evidence</dt><dd>{f.evidence}</dd>{f.metrics.financialImpactInr ? <><dt className="font-semibold">Possible cost</dt><dd>{formatINR(f.metrics.financialImpactInr)}{f.metrics.financialImpactNote ? `, based on ${f.metrics.financialImpactNote}` : ""}</dd></> : null}{f.recommendedAction && <><dt className="font-semibold">What to do</dt><dd>{f.recommendedAction}</dd></>}<dt className="font-semibold">Source</dt><dd><Source f={f} /></dd></dl>
              </li>))}</ul> : <p className="panel p-5 text-muted">No concerns are documented. Read the missing information under Sources too, because a gap isn&apos;t a clean result.</p>}
          </Section>

          <Section id="negotiation" title="Negotiation intelligence" intro={`${n.basis} No saving is guaranteed.`}>
            {n.opening && <Facts rows={[["Suggested opening offer", formatShort(n.opening)], ["Supported range", `${formatShort(n.targetLow!)} to ${formatShort(n.targetHigh!)}`]]} />}
            <div className="grid gap-8 md:grid-cols-2">{([["Talking points", n.points], ["Charges to question", n.questionCharges], ["Questions to ask", n.questions], ["Documents to request", n.documents]] as const).map(([t, i]) => <div key={t}><h3 className="mb-2 text-lg">{t}</h3><List items={i} /></div>)}</div>
            <div className="panel p-5"><h3 className="mb-2 text-lg">How you could put it</h3>{n.script.map((x) => <p key={x} className="mb-2 max-w-[65ch] last:mb-0">{x}</p>)}</div>
          </Section>

          <Section id="final" title="Final assessment">
            <div><ToneLabel tone={tone} className="text-xl">{OUTCOMES[s.outcome]}</ToneLabel><p className="mt-1 max-w-[68ch]">{s.outcomeReason}</p></div>
            <ol className="grid gap-5 md:grid-cols-2">{r.checklist.map((c) => <li key={c.stage} className="rise panel p-5"><h3 className="mb-3 text-lg">{c.stage}</h3><ul className="space-y-2.5">{c.items.map((x) => <li key={x}><label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-blue" /><span>{x}</span></label></li>)}</ul></li>)}</ol>
          </Section>

          <Section id="sources" title="Sources and methodology" intro="Each finding records its source, the date we checked it and how far we could verify it.">
            <div><h3 className="mb-2 text-lg">Missing information</h3>{r.missing.length ? <List items={r.missing} /> : <p className="text-muted">Nothing is missing.</p>}</div>
            {r.conflicts.length > 0 && <div><h3 className="mb-2 text-lg">Conflicting records</h3><List items={r.conflicts} /></div>}
            <div><h3 className="mb-2 text-lg">Sources</h3><List items={[...new Set(r.findings.filter((f) => f.status !== "not_applicable").map((f) => `${f.sourceName}, checked ${formatDate(f.retrievedAt)}`))]} /></div>
            <div><h3 className="mb-2 text-lg">Limits of this report</h3><List items={r.limitations} /></div>
          </Section>
        </div>
      </div>
    </>
  );
}
