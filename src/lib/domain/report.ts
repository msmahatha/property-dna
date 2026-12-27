/** Assembles a complete report from evidence. Pure: the same inputs always produce the same report. */
import { checksFor } from "./checks";
import { computeCosts, type CostBreakdown } from "./costs";
import { futureValue, grossYield, netYield, premiumPct, pricePerSqft, quantile } from "./finance";
import { formatINR, formatRate, formatShort } from "./money";
import { OUTCOMES, scoreProperty, type ScoreCard } from "./scoring";
import {
  AREA_BASES, CATEGORIES, OBJECTIVES, PROPERTY_STATUSES, PROPERTY_TYPES, SCENARIOS, SEVERITIES,
  type Assumptions, type Category, type Comparable, type Finding, type PropertyInput, type ScenarioKey, type Severity, type Weights,
} from "./types";

export type CheckState = "verified" | "partial" | "conflicting" | "user_provided" | "unavailable" | "professional" | "not_applicable";
export type Tone = "good" | "attention" | "critical" | "unknown";
export interface CheckResult { key: string; category: Category; label: string; state: CheckState; tone: Tone; findingIds: string[] }

export interface Benchmark { kind: "asking" | "registered"; basis: string; low: number; mid: number; high: number; count: number }
export interface Negotiation {
  opening: number | null; targetLow: number | null; targetHigh: number | null; basis: string;
  questionCharges: string[]; documents: string[]; questions: string[]; points: string[]; script: string[];
}
export interface ScenarioResult { key: ScenarioKey; label: string; growthPct: number; year5: number; year10: number; series: number[] }

export interface ReportContent {
  schema: 1;
  meta: { isDemo: boolean; generatedAt: string; researchedFrom: string | null; researchedTo: string | null; expertReviewed: boolean };
  property: PropertyInput;
  summary: string;
  coverage: { total: number; covered: number; pct: number; checks: CheckResult[] };
  score: ScoreCard;
  price: { ratePerSqft: number | null; rateBasis: string; carpetRate: number | null; benchmark: Benchmark | null; premium: number | null; excluded: number; comparables: Comparable[]; marketLow: number | null; marketHigh: number | null };
  costs: CostBreakdown | null;
  investment: {
    monthlyRent: number | null; grossYield: number | null; netYield: number | null; annualExpenses: number; vacancyPct: number;
    historicalPct: number | null; scenarios: ScenarioResult[]; assumptions: { label: string; value: string }[];
  };
  negotiation: Negotiation;
  risks: Finding[];
  findings: Finding[];
  strengths: string[]; concerns: string[]; nextSteps: string[];
  checklist: { stage: string; items: string[] }[];
  missing: string[]; conflicts: string[]; limitations: string[];
}

export const DEFAULT_GROWTH: Record<ScenarioKey, number> = { downside: -2, conservative: 2, moderate: 5, optimistic: 8 };
const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "informational"];
const PURCHASE_COVERAGE = 50;

function evaluateChecks(p: PropertyInput, findings: Finding[]): CheckResult[] {
  return checksFor(p.type, p.status).map((c) => {
    const fs = findings.filter((f) => f.checkKey === c.key);
    const by = (s: Finding["status"]) => fs.some((f) => f.status === s);
    const state: CheckState = by("conflicting") ? "conflicting" : by("verified") ? "verified" : by("partially_verified") ? "partial"
      : by("not_applicable") ? "not_applicable" : by("user_provided") ? "user_provided" : c.professional ? "professional" : "unavailable";
    const evid = fs.filter((f) => ["verified", "partially_verified", "conflicting"].includes(f.status));
    const worst = SEVERITY_ORDER.find((s) => evid.some((f) => f.polarity === "concern" && f.severity === s));
    // A missing record is grey, never red. Red needs documented evidence.
    const tone: Tone = worst === "critical" || worst === "high" ? "critical"
      : worst === "medium" || worst === "low" || state === "conflicting" ? "attention"
      : evid.some((f) => f.polarity === "positive") ? "good" : evid.length ? "good" : "unknown";
    return { key: c.key, category: c.category, label: c.label, state, tone, findingIds: fs.map((f) => f.id) };
  });
}

function benchmarkFor(p: PropertyInput, comparables: Comparable[]) {
  // Compare like with like: the quoted basis first, then carpet if we know the carpet area.
  const options: { basis: string; sqft: number | null }[] = [{ basis: p.area.basis, sqft: p.area.sqft }];
  if (p.area.basis !== "carpet" && p.carpetSqft) options.push({ basis: "carpet", sqft: p.carpetSqft });
  for (const kind of ["registered", "asking"] as const) {
    for (const o of options) {
      const set = comparables.filter((c) => c.kind === kind && c.areaBasis === o.basis);
      if (set.length >= 3 && o.sqft && p.totalPrice) {
        const rates = set.map((c) => c.ratePerSqft);
        const b: Benchmark = { kind, basis: o.basis, low: quantile(rates, 0.25), mid: quantile(rates, 0.5), high: quantile(rates, 0.75), count: set.length };
        return { benchmark: b, sqft: o.sqft, premium: premiumPct(p.totalPrice / o.sqft, b.mid) };
      }
    }
  }
  return { benchmark: null, sqft: null, premium: null };
}

function negotiation(p: PropertyInput, b: Benchmark | null, sqft: number | null, premium: number | null, risks: Finding[], costs: CostBreakdown | null, highRisk: boolean): Negotiation {
  const round = (n: number) => Math.round(n / 10000) * 10000;
  let opening: number | null = null, targetLow: number | null = null, targetHigh: number | null = null, basis: string;
  if (b && sqft && p.totalPrice && premium !== null) {
    if (premium > 0) {
      targetLow = round(Math.max(b.low * sqft, p.totalPrice * 0.85));
      targetHigh = round(Math.max(b.mid * sqft, p.totalPrice * 0.85));
      opening = round(Math.max(b.low * sqft * 0.98, p.totalPrice * 0.82));
      basis = `The range runs from the lower quartile to the median of ${b.count} ${b.kind} comparables, and never goes more than 15% below your offer.`;
    } else {
      targetHigh = p.totalPrice; targetLow = round(p.totalPrice * 0.97); opening = round(p.totalPrice * 0.96);
      basis = `Your offer is already at or below the median of ${b.count} ${b.kind} comparables, so the evidence supports only a small reduction.`;
    }
  } else basis = "There are not enough like-for-like comparables to support a price range. Negotiate on charges and terms instead.";

  if (highRisk) basis = `Settle the critical concerns first. No discount makes up for them. ${basis}`;

  const uc = p.status === "pre_launch" || p.status === "under_construction";
  const isLand = p.type === "residential_plot" || p.type === "agricultural_land";
  const questionCharges = (costs?.lines ?? []).filter((l) => l.group === "builder" && l.amount).map((l) => `${l.label}: ${formatINR(l.amount!)}. Ask what it covers and whether it can be waived.`);
  if (!questionCharges.length) questionCharges.push("Ask for a written cost sheet listing every charge beyond the base price.");

  const documents = [
    ...(isLand ? ["Approved layout plan with the approval number", "Land-use or conversion order", "Survey sketch matching the plot on the ground"] : ["Sanctioned building plan"]),
    ...(p.status !== "resale" && p.type !== "agricultural_land" ? ["RERA registration certificate for this exact phase"] : []),
    ...(uc ? ["Draft agreement for sale", "Construction-linked payment schedule"] : isLand ? [] : ["Occupancy and completion certificates"]),
    ...(p.status === "resale" ? ["Seller's title deed and previous chain of deeds", "Loan closure or lender's no-objection letter", "Society or association no-dues certificate"] : []),
    "Encumbrance certificate for at least the last 13 years", "Latest property tax receipt",
  ];
  const questions = [
    ...(uc ? ["What possession date is registered with RERA, and has it been extended?", "What compensation is written into the agreement if possession is late?"] : []),
    ...(p.area.basis === "super_built_up" ? ["What is the RERA carpet area in the agreement, and how is the loading calculated?"] : []),
    "Which charges are payable beyond this quote, and when?",
    "Is any part of this property or land mortgaged or under dispute?",
    ...risks.slice(0, 3).map((r) => `What is the current position on this: ${r.title.toLowerCase()}?`),
  ];
  const points: string[] = [];
  if (b && premium !== null && premium > 0) points.push(`The quoted rate is ${premium.toFixed(1)}% above the median of ${b.count} ${b.kind} comparables (${formatRate(b.mid)}).`);
  risks.filter((r) => r.status === "verified" || r.status === "partially_verified").slice(0, 3).forEach((r) => points.push(`${r.title}. ${r.recommendedAction}`.trim()));
  if (!points.length) points.push("Lead with certainty: a quick, documented purchase in return for better terms or waived charges.");
  const script = opening
    ? [`"I like ${p.projectName} and I can decide quickly if the numbers work."`,
       premium && premium > 0 ? `"Similar homes I've checked are around ${formatRate(b!.mid)}. Yours works out higher, so I'd like to start at ${formatShort(opening)}."` : `"The price is close to what I've seen nearby. At ${formatShort(opening)} with charges itemised, I'm ready to move."`,
       `"Before I pay a token amount, please send me the documents on this list."`]
    : [`"Before we talk about price, please send me an itemised cost sheet and the documents on this list."`];
  return { opening, targetLow, targetHigh, basis, questionCharges, documents, questions, points, script };
}

function buildChecklist(p: PropertyInput, risks: Finding[]) {
  const uc = p.status === "pre_launch" || p.status === "under_construction", isLand = p.type === "residential_plot" || p.type === "agricultural_land";
  const urgent = risks.filter((r) => ["critical", "high"].includes(r.severity) && r.recommendedAction).map((r) => r.recommendedAction);
  return [
    { stage: "Before paying the token amount", items: [...urgent, ...(p.status !== "resale" && p.type !== "agricultural_land" ? ["Match the RERA number to this exact project and phase on the state portal."] : []), "Get the refund terms for the token amount in writing.", "Get an itemised cost sheet."] },
    { stage: "Before signing the agreement", items: ["Have a property lawyer review the title chain and encumbrance certificate.", ...(p.area.basis !== "plot" ? ["Check that the agreement states the carpet area."] : ["Have the plot measured and matched to the survey sketch."]), ...(uc ? ["Check the possession date, grace period and delay compensation clauses."] : []), "Confirm loan eligibility on this property with your bank."] },
    { stage: "Before registration", items: ["Confirm stamp duty and guidance value with the sub-registrar.", "Deduct 1% TDS if the price is ₹50 lakh or more, and check the current rule with a tax adviser.", "Get no-dues letters for tax, utilities and maintenance."] },
    { stage: "Before taking possession", items: isLand ? ["Check boundary markers, road access and water and power connections.", "Apply for mutation in your name."] : ["Get a copy of the occupancy certificate.", "Inspect the unit and record defects in writing.", "Apply for mutation and transfer utility connections."] },
  ];
}

export function templateSummary(r: Omit<ReportContent, "summary">): string {
  const p = r.property, s: string[] = [];
  s.push(`${p.projectName} is ${/^[AEIOU]/.test(PROPERTY_TYPES[p.type]) ? "an" : "a"} ${PROPERTY_TYPES[p.type].toLowerCase()} in ${p.location.locality}, ${p.location.city}${p.totalPrice ? `, offered at ${formatShort(p.totalPrice)}` : ""}.`);
  if (r.price.premium !== null) s.push(`The offer is ${Math.abs(r.price.premium).toFixed(1)}% ${r.price.premium >= 0 ? "above" : "below"} the median of ${r.price.benchmark!.count} comparable ${r.price.benchmark!.kind === "asking" ? "asking prices" : "registered sales"}.`);
  else s.push("There were not enough like-for-like comparables to judge the price.");
  const top = r.risks[0];
  if (top && !r.score.outcomeReason.includes(top.title)) s.push(`The most serious point is: ${top.title.charAt(0).toLowerCase() + top.title.slice(1)}.`);
  s.push(`Our assessment is “${OUTCOMES[r.score.outcome]}”. ${r.score.outcomeReason}`);
  s.push(`We found evidence for ${r.coverage.covered} of ${r.coverage.total} applicable checks.`);
  return s.join(" ");
}

export interface BuildInput {
  property: PropertyInput; findings: Finding[]; comparables: Comparable[]; assumptions: Assumptions; weights: Weights;
  isDemo: boolean; expertReviewed: boolean; now: string; summary?: string | null;
}

export function buildReport(i: BuildInput): ReportContent {
  const p = i.property, a = i.assumptions;
  const checks = evaluateChecks(p, i.findings);
  const relevant = checks.filter((c) => c.state !== "not_applicable");
  const covered = relevant.filter((c) => ["verified", "partial", "conflicting"].includes(c.state)).length;
  const { benchmark, sqft, premium } = benchmarkFor(p, i.comparables);
  const costs = computeCosts(p, a, "standard", i.now.slice(0, 10));

  const rentF = i.findings.find((f) => f.metrics.monthlyRent && ["verified", "partially_verified"].includes(f.status));
  const monthlyRent = rentF?.metrics.monthlyRent ?? null;
  const vacancyPct = a.vacancyPct ?? 8;
  const annualExpenses = (a.monthlyMaintenance ?? 0) * 12 + (a.annualPropertyTax ?? 0);
  const effectiveRent = monthlyRent === null ? null : monthlyRent * 12 * (1 - vacancyPct / 100);
  const gross = monthlyRent !== null && p.totalPrice ? grossYield(monthlyRent * 12, p.totalPrice) : null;
  const net = effectiveRent !== null && costs ? netYield(effectiveRent, annualExpenses, costs.total) : null;
  const historical = i.findings.find((f) => f.metrics.historicalAppreciationPct !== undefined && f.status !== "unverified")?.metrics.historicalAppreciationPct ?? null;

  const growth = { ...DEFAULT_GROWTH, ...(a.growth ?? {}) };
  const scenarios: ScenarioResult[] = p.totalPrice ? (Object.keys(SCENARIOS) as ScenarioKey[]).map((k) => {
    const series = Array.from({ length: 11 }, (_, y) => Math.round(futureValue(p.totalPrice!, growth[k], y)!));
    return { key: k, label: SCENARIOS[k], growthPct: growth[k], year5: series[5], year10: series[10], series };
  }) : [];

  const score = scoreProperty({ findings: i.findings, weights: i.weights, premium, comparableCount: benchmark?.count ?? 0, netYield: net });
  const risks = i.findings.filter((f) => f.polarity === "concern" && f.status !== "not_applicable")
    .sort((x, y) => SEVERITY_ORDER.indexOf(x.severity) - SEVERITY_ORDER.indexOf(y.severity));
  const positives = i.findings.filter((f) => f.polarity === "positive" && ["verified", "partially_verified"].includes(f.status));
  const dates = i.findings.filter((f) => ["verified", "partially_verified", "conflicting"].includes(f.status)).map((f) => f.retrievedAt).sort();
  const missing = checks.filter((c) => ["unavailable", "professional", "user_provided"].includes(c.state))
    .map((c) => c.state === "professional" ? `${c.label}: needs a property lawyer` : c.state === "user_provided" ? `${c.label}: only your own answer, not independently confirmed` : `${c.label}: no record was available to us`);
  const nego = negotiation(p, benchmark, sqft, premium, risks, costs, score.outcome === "high_risk");
  const checklist = buildChecklist(p, risks);

  const body: Omit<ReportContent, "summary"> = {
    schema: 1,
    meta: { isDemo: i.isDemo, generatedAt: i.now, researchedFrom: dates[0] ?? null, researchedTo: dates.at(-1) ?? null, expertReviewed: i.expertReviewed },
    property: p,
    coverage: { total: relevant.length, covered, pct: relevant.length ? Math.round((covered / relevant.length) * 100) : 0, checks },
    score,
    price: {
      ratePerSqft: p.totalPrice && p.area.sqft ? pricePerSqft(p.totalPrice, p.area.sqft) : null,
      rateBasis: AREA_BASES[p.area.basis], carpetRate: p.totalPrice && p.carpetSqft ? pricePerSqft(p.totalPrice, p.carpetSqft) : null,
      benchmark, premium, comparables: i.comparables,
      excluded: benchmark ? i.comparables.filter((c) => c.areaBasis !== benchmark.basis).length : i.comparables.length,
      marketLow: benchmark && sqft ? benchmark.low * sqft : null, marketHigh: benchmark && sqft ? benchmark.high * sqft : null,
    },
    costs,
    investment: {
      monthlyRent, grossYield: gross, netYield: net, annualExpenses, vacancyPct, historicalPct: historical, scenarios,
      assumptions: [
        { label: "Vacancy", value: `${vacancyPct}% of the year` },
        { label: "Maintenance", value: a.monthlyMaintenance ? `${formatINR(a.monthlyMaintenance)} a month` : "Not known, so left out" },
        { label: "Property tax", value: a.annualPropertyTax ? `${formatINR(a.annualPropertyTax)} a year` : "Not known, so left out" },
        { label: "Growth rates", value: scenarios.map((s) => `${s.label} ${s.growthPct}%`).join(", ") || "Not calculated" },
      ],
    },
    negotiation: nego, risks, findings: i.findings,
    strengths: positives.slice(0, 5).map((f) => f.title), concerns: risks.slice(0, 5).map((f) => `${f.title} (${SEVERITIES[f.severity].toLowerCase()})`),
    nextSteps: checklist[0].items.slice(0, 4), checklist, missing,
    conflicts: i.findings.filter((f) => f.status === "conflicting").map((f) => `${f.title}: ${f.description}`),
    limitations: [
      "Public-record research does not establish clear legal title and does not replace a property lawyer.",
      "Projections are arithmetic on stated growth rates. They are not forecasts, and no return is guaranteed.",
      "A check marked as having no record means we did not find one. It is not a finding that something is wrong.",
      "Asking prices are what sellers want. They are often higher than registered sale prices.",
      "This report is research, not legal, tax or investment advice.",
    ],
  };
  return { ...body, summary: i.summary?.trim() || templateSummary(body) };
}

/* ---------- Free preliminary view ---------- */

export interface PreliminaryRow { key: string; title: string; label: string; tone: Tone }
export interface Preliminary {
  property: PropertyInput; rows: PreliminaryRow[]; strip: { label: string; tone: Tone; covered: boolean; category: Category }[];
  coverage: { covered: number; total: number; pct: number }; ratePerSqft: number | null;
  warnings: { title: string; description: string; action: string; severity: Severity; sourceName: string; sourceUrl: string | null; userProvided: boolean }[];
  observations: string[]; canPurchase: boolean; blockedReason: string | null; missing: string[];
}

/** What a customer sees before paying. Never carries paid figures, and never hides a serious known concern. */
export function toPreliminary(r: ReportContent): Preliminary {
  const row = (key: string, title: string, cats: Category[]): PreliminaryRow => {
    const cs = r.coverage.checks.filter((c) => cats.includes(c.category));
    const got = cs.filter((c) => ["verified", "partial", "conflicting"].includes(c.state));
    if (!got.length) return { key, title, label: "Not enough information yet", tone: "unknown" };
    const tone: Tone = got.some((c) => c.tone === "critical") ? "critical" : got.some((c) => c.tone === "attention") ? "attention" : "good";
    return { key, title, tone, label: tone === "critical" ? "Material concern documented" : tone === "attention" ? "Requires attention" : `${got.length} of ${cs.length} records located` };
  };
  const prem = r.price.premium;
  const rows: PreliminaryRow[] = [
    prem === null ? { key: "price", title: "Price comparison", label: "Not enough comparables yet", tone: "unknown" }
      : prem > 5 ? { key: "price", title: "Price comparison", label: "Requires attention", tone: "attention" }
      : { key: "price", title: "Price comparison", label: "In line with comparables", tone: "good" },
    row("developer", "Developer", ["developer"]),
    row("legal", "Legal and regulatory", ["legal"]),
    row("construction", "Construction and delivery", ["construction"]),
    { key: "costs", title: "Additional costs", label: r.costs?.complete ? "Estimate available" : r.costs ? "Partial estimate available" : "Price needed", tone: "unknown" },
    row("location", "Location", ["location"]),
    r.investment.netYield !== null ? { key: "investment", title: "Investment potential", label: "Detailed analysis available", tone: "unknown" } : { key: "investment", title: "Investment potential", label: "Not enough information yet", tone: "unknown" },
  ];
  const legal = r.score.categories.find((c) => c.category === "legal")?.score != null;
  const enough = r.coverage.pct >= PURCHASE_COVERAGE && prem !== null && legal;
  return {
    property: r.property, rows, ratePerSqft: r.price.ratePerSqft,
    strip: r.coverage.checks.filter((c) => c.state !== "not_applicable").map((c) => ({ label: c.label, tone: c.tone, category: c.category, covered: ["verified", "partial", "conflicting"].includes(c.state) })),
    coverage: { covered: r.coverage.covered, total: r.coverage.total, pct: r.coverage.pct },
    warnings: r.risks.filter((f) => ["critical", "high"].includes(f.severity)).map((f) => ({
      title: f.title, description: f.description, action: f.recommendedAction, severity: f.severity, sourceName: f.sourceName, sourceUrl: f.sourceUrl, userProvided: f.status === "user_provided",
    })),
    observations: [
      ...(r.price.ratePerSqft ? [`Your quote works out to ${formatRate(r.price.ratePerSqft)} on ${r.price.rateBasis.toLowerCase()}.`] : ["We could not work out a rate per sq ft because the price or area is not confirmed."]),
      ...(r.property.area.basis === "super_built_up" || r.property.area.basis === "unknown" ? ["Ask for the RERA carpet area. It is the area you can actually use, and the one to compare."] : []),
      `Status: ${PROPERTY_STATUSES[r.property.status]}. Purpose: ${OBJECTIVES[r.property.objective]}.`,
    ],
    canPurchase: enough,
    blockedReason: enough ? null : `We have evidence for ${r.coverage.covered} of ${r.coverage.total} checks. We only sell a report when at least half are covered, including legal records and three like-for-like price comparables.`,
    missing: r.missing.slice(0, 8),
  };
}

/** Plain-text sections. Used for retrieval by the report assistant and stored with each version. */
export function reportSections(r: ReportContent): { key: string; title: string; body: string }[] {
  const f = (c: Category[]) => r.findings.filter((x) => c.includes(x.category)).map((x) => `${x.title} [${x.status}, ${x.severity}${x.claimType === "allegation" ? ", allegation" : ""}]: ${x.description}`).join("\n") || "No findings recorded.";
  const p = r.property, b = r.price.benchmark;
  return [
    { key: "summary", title: "Executive summary", body: r.summary },
    { key: "score", title: "Property DNA score", body: `Overall: ${r.score.overall ?? "not calculated"}. Outcome: ${OUTCOMES[r.score.outcome]}. ${r.score.outcomeReason}\n${r.score.categories.map((c) => `${c.label} (${c.weight}%): ${c.score ?? "not scored"}. ${c.explanation}`).join("\n")}` },
    { key: "developer", title: "Developer DNA", body: f(["developer"]) },
    { key: "legal", title: "Legal and regulatory DNA", body: f(["legal"]) },
    { key: "financial", title: "Financial DNA", body: [
      p.totalPrice ? `Offered price ${formatINR(p.totalPrice)} (${formatShort(p.totalPrice)}).` : "Price not confirmed.",
      r.price.ratePerSqft ? `Rate ${formatRate(r.price.ratePerSqft)} on ${r.price.rateBasis}.` : "",
      r.price.carpetRate ? `Rate ${formatRate(r.price.carpetRate)} on carpet area.` : "",
      b ? `${b.count} ${b.kind} comparables, median ${formatRate(b.mid)}, range ${formatRate(b.low)} to ${formatRate(b.high)}. Offer is ${r.price.premium!.toFixed(1)}% from the median. Estimated range ${formatShort(r.price.marketLow!)} to ${formatShort(r.price.marketHigh!)}.` : "Not enough like-for-like comparables.",
      ...(r.costs?.lines ?? []).map((l) => `${l.label}: ${l.amount === null ? "not known" : formatINR(l.amount)} (${l.basis})`),
      r.costs ? `Estimated total acquisition cost ${formatINR(r.costs.total)}.` : ""].filter(Boolean).join("\n") },
    { key: "location", title: "Location DNA", body: f(["location"]) },
    { key: "construction", title: "Construction and delivery", body: f(["construction"]) },
    { key: "investment", title: "Investment DNA", body: [
      r.investment.monthlyRent ? `Estimated rent ${formatINR(r.investment.monthlyRent)} a month. Gross yield ${r.investment.grossYield?.toFixed(1)}%, net yield ${r.investment.netYield?.toFixed(1)}%.` : "No rent evidence was available.",
      ...r.investment.scenarios.map((s) => `${s.label} at ${s.growthPct}% a year: ${formatShort(s.year5)} after 5 years, ${formatShort(s.year10)} after 10 years.`), f(["investment", "liquidity"])].join("\n") },
    { key: "risks", title: "Hidden risks", body: r.risks.map((x) => `${SEVERITIES[x.severity]}: ${x.title}. ${x.description} Action: ${x.recommendedAction}`).join("\n") || "No concerns recorded." },
    { key: "negotiation", title: "Negotiation intelligence", body: [
      r.negotiation.opening ? `Opening offer ${formatShort(r.negotiation.opening)}. Target ${formatShort(r.negotiation.targetLow!)} to ${formatShort(r.negotiation.targetHigh!)}.` : "No price range is supported.", r.negotiation.basis,
      ...r.negotiation.points, "Questions: " + r.negotiation.questions.join(" "), "Documents to request: " + r.negotiation.documents.join("; ")].join("\n") },
    { key: "final", title: "Final assessment", body: `${OUTCOMES[r.score.outcome]}. ${r.score.outcomeReason}\n${r.checklist.map((c) => `${c.stage}: ${c.items.join(" ")}`).join("\n")}` },
    { key: "sources", title: "Sources and methodology", body: `Missing: ${r.missing.join("; ") || "nothing"}\nConflicts: ${r.conflicts.join("; ") || "none"}\n${r.limitations.join("\n")}` },
  ];
}
export { CATEGORIES };
