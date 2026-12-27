/** Transparent, deterministic scoring. No language model is involved anywhere in this file. */
import { CATEGORIES, type Category, type Confidence, type Finding, type Severity, type Verification, type Weights } from "./types";

export const DEFAULT_WEIGHTS: Weights = { developer: 15, legal: 20, price: 20, location: 15, construction: 10, investment: 10, liquidity: 10 };
export const RULES = {
  base: 60, positive: 10, ceiling: 90,
  deduction: { critical: 60, high: 30, medium: 15, low: 6, informational: 0 } satisfies Record<Severity, number>,
  trust: { verified: 1, partially_verified: 0.6, conflicting: 0.4, user_provided: 0, unverified: 0, unavailable: 0, not_applicable: 0 } satisfies Record<Verification, number>,
  minFindings: 2, minWeightScored: 70, criticalCap: 35, partialCriticalCap: 50, highLegalCap: 60,
};
/** [premium %, score] */
const PRICE_CURVE: [number, number][] = [[-10, 95], [0, 75], [5, 65], [10, 50], [20, 25], [30, 10]];
/** [net yield %, score] */
const YIELD_CURVE: [number, number][] = [[0, 20], [1, 35], [2, 50], [3, 65], [4, 80], [6, 95]];

export function interpolate(curve: [number, number][], x: number): number {
  if (x <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [x1, y1] = curve[i - 1], [x2, y2] = curve[i];
    if (x <= x2) return Math.round(y1 + ((y2 - y1) * (x - x1)) / (x2 - x1));
  }
  return curve[curve.length - 1][1];
}

export interface CategoryScore {
  category: Category; label: string; weight: number; score: number | null; confidence: Confidence;
  method: string; explanation: string; findingIds: string[];
}
export const OUTCOMES = {
  favourable: "Favourable findings", negotiate: "Consider negotiating", caution: "Proceed with caution",
  high_risk: "High documented risk", insufficient: "Insufficient evidence",
} as const;
export type Outcome = keyof typeof OUTCOMES;
export interface ScoreCard {
  categories: CategoryScore[]; overall: number | null; uncapped: number | null; cap: { limit: number; reason: string } | null;
  scoredWeight: number; outcome: Outcome; outcomeReason: string;
}

const evidenced = (f: Finding) => RULES.trust[f.status] > 0;
const confidenceOf = (n: number): Confidence => (n >= 4 ? "high" : n >= 2 ? "medium" : "low");

function fromFindings(category: Category, weight: number, findings: Finding[]): CategoryScore {
  const used = findings.filter((f) => f.category === category && evidenced(f));
  const strong = used.filter((f) => f.status === "verified").length;
  const base = {
    category, label: CATEGORIES[category], weight, findingIds: used.map((f) => f.id), confidence: confidenceOf(strong),
    method: `Starts at ${RULES.base}. Each evidenced positive finding adds up to ${RULES.positive}. Concerns subtract by severity (critical ${RULES.deduction.critical}, high ${RULES.deduction.high}, medium ${RULES.deduction.medium}, low ${RULES.deduction.low}). Partly verified findings count for 60%, conflicting ones for 40%, unverified ones for nothing. The ceiling is ${RULES.ceiling}, because records alone can't prove a property is perfect.`,
  };
  if (used.length < RULES.minFindings)
    return { ...base, score: null, confidence: "low", explanation: `Not scored: ${used.length} of the ${RULES.minFindings} evidenced findings needed.` };
  const plus = used.filter((f) => f.polarity === "positive").reduce((s, f) => s + RULES.positive * RULES.trust[f.status], 0);
  const minus = used.filter((f) => f.polarity === "concern").reduce((s, f) => s + RULES.deduction[f.severity] * RULES.trust[f.status], 0);
  const score = Math.max(0, Math.min(RULES.ceiling, Math.round(RULES.base + plus - minus)));
  const p = used.filter((f) => f.polarity === "positive").length, c = used.filter((f) => f.polarity === "concern").length;
  return { ...base, score, explanation: `${p} positive ${p === 1 ? "finding" : "findings"} added ${Math.round(plus)} points and ${c} ${c === 1 ? "concern" : "concerns"} removed ${Math.round(minus)}.` };
}

export function scoreProperty(i: { findings: Finding[]; weights: Weights; premium: number | null; comparableCount: number; netYield: number | null }): ScoreCard {
  const { findings, weights } = i;
  const categories = (Object.keys(CATEGORIES) as Category[]).filter((c) => weights[c] > 0).map((c): CategoryScore => {
    if (c === "price") {
      const ids = findings.filter((f) => f.category === "price" && evidenced(f)).map((f) => f.id);
      const b = { category: c, label: CATEGORIES[c], weight: weights[c], findingIds: ids,
        method: "Based only on how far the offered rate sits from the median comparable rate on the same area basis: 75 at the median, 50 at 10% above it, 25 at 20% above it." };
      if (i.premium === null) return { ...b, score: null, confidence: "low", explanation: "Not scored: fewer than three comparables share your area basis." };
      return { ...b, score: interpolate(PRICE_CURVE, i.premium), confidence: i.comparableCount >= 6 ? "high" : "medium",
        explanation: `The offer is ${Math.abs(i.premium).toFixed(1)}% ${i.premium >= 0 ? "above" : "below"} the median of ${i.comparableCount} comparables.` };
    }
    if (c === "investment") {
      if (i.netYield === null) return fromFindings(c, weights[c], findings);
      const ids = findings.filter((f) => f.category === "investment" && evidenced(f)).map((f) => f.id);
      return { category: c, label: CATEGORIES[c], weight: weights[c], findingIds: ids, score: interpolate(YIELD_CURVE, i.netYield), confidence: "medium",
        method: "Based on estimated net rental yield: 50 at 2%, 65 at 3%, 80 at 4%. Future appreciation is not scored because it cannot be evidenced.",
        explanation: `Estimated net rental yield is ${i.netYield.toFixed(1)}% a year.` };
    }
    return fromFindings(c, weights[c], findings);
  });

  const scored = categories.filter((c) => c.score !== null);
  const scoredWeight = scored.reduce((s, c) => s + c.weight, 0);
  const has = (c: Category) => scored.some((s) => s.category === c);
  const enough = scoredWeight >= RULES.minWeightScored && has("legal") && has("price");
  const uncapped = enough ? Math.round(scored.reduce((s, c) => s + c.score! * c.weight, 0) / scoredWeight) : null;

  const concerns = findings.filter((f) => f.polarity === "concern");
  const critical = concerns.find((f) => f.severity === "critical" && f.status === "verified");
  const partial = concerns.find((f) => f.severity === "critical" && (f.status === "partially_verified" || f.status === "conflicting"));
  const highs = concerns.filter((f) => f.severity === "high" && evidenced(f));
  const highLegal = highs.find((f) => f.category === "legal" && f.status === "verified");
  const cap = critical ? { limit: RULES.criticalCap, reason: `Verified critical concern: ${critical.title}` }
    : partial ? { limit: RULES.partialCriticalCap, reason: `Possible critical concern: ${partial.title}` }
    : highLegal ? { limit: RULES.highLegalCap, reason: `Verified high-severity legal concern: ${highLegal.title}` } : null;
  const overall = uncapped === null ? null : cap ? Math.min(uncapped, cap.limit) : uncapped;

  let outcome: Outcome, outcomeReason: string;
  if (critical) { outcome = "high_risk"; outcomeReason = `A verified critical concern outweighs every other result: ${critical.title}.`; }
  else if (overall === null) {
    outcome = "insufficient";
    outcomeReason = `Only ${scoredWeight}% of the score could be evidenced. An overall view needs ${RULES.minWeightScored}%, including legal and price.`;
  } else if (partial || highs.length) { outcome = "caution"; outcomeReason = `Resolve this before you commit: ${(partial ?? highs[0]).title}.`; }
  else if (i.premium !== null && i.premium > 5) { outcome = "negotiate"; outcomeReason = `No high-severity concern was found, but the offer is ${i.premium.toFixed(1)}% above the comparable median.`; }
  else if (overall >= 65) { outcome = "favourable"; outcomeReason = "No high-severity concern was found and the offer is in line with comparables."; }
  else { outcome = "caution"; outcomeReason = `The combined score of ${overall} reflects several smaller concerns.`; }

  return { categories, overall, uncapped, cap: cap && uncapped !== null && uncapped > cap.limit ? cap : null, scoredWeight, outcome, outcomeReason };
}

/** Most specific scheme wins: type and objective, then type, then objective, then default. */
export function resolveWeights(rows: { scheme: string; category: string; weight: number }[], type: string, objective: string): Weights {
  for (const scheme of [`type:${type}|objective:${objective}`, `type:${type}`, `objective:${objective}`, "default"]) {
    const m = rows.filter((r) => r.scheme === scheme);
    if (m.length === 7 && m.reduce((s, r) => s + r.weight, 0) === 100) return Object.fromEntries(m.map((r) => [r.category, r.weight])) as Weights;
  }
  return DEFAULT_WEIGHTS;
}
