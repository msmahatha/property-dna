import { json, q, type Q } from "../db";
import { resolveWeights } from "../domain/scoring";
import { buildReport, toPreliminary, type ReportContent } from "../domain/report";
import type { Assumptions, Comparable, Finding, PropertyInput } from "../domain/types";
import { isDemo } from "../env";
import type { NewFinding } from "../research/providers";

const iso = (d: unknown) => (d instanceof Date ? d.toISOString() : String(d));

export const toFinding = (r: Record<string, any>): Finding => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
  id: r.id, propertyId: r.property_id, category: r.category, checkKey: r.check_key, title: r.title, description: r.description, polarity: r.polarity, claimType: r.claim_type,
  sourceName: r.source_name, sourceUrl: r.source_url, documentId: r.document_id, retrievedAt: iso(r.retrieved_at), evidence: r.evidence, confidence: r.confidence, status: r.verification_status,
  severity: r.severity, recommendedAction: r.recommended_action, metrics: r.metrics,
});
export const toComparable = (r: Record<string, any>): Comparable => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
  id: r.id, kind: r.kind, label: r.label, areaBasis: r.area_basis, areaSqft: r.area_sqft, ratePerSqft: r.rate_per_sqft, observedOn: r.observed_on instanceof Date ? r.observed_on.toISOString().slice(0, 10) : String(r.observed_on).slice(0, 10), sourceName: r.source_name, sourceUrl: r.source_url,
});

export async function insertFinding(run: Q, propertyId: string, provider: string, f: NewFinding, by: string | null = null): Promise<string> {
  const [r] = await run(`insert into research_findings (property_id, category, check_key, title, description, polarity, claim_type, source_name, source_url, document_id, retrieved_at, evidence, confidence, verification_status, severity, recommended_action, metrics, provider_key, created_by, is_demo)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::text::jsonb,$18,$19,$20) returning id`,
    [propertyId, f.category, f.checkKey, f.title, f.description, f.polarity, f.claimType, f.sourceName, f.sourceUrl, f.documentId, f.retrievedAt, f.evidence, f.confidence, f.status, f.severity, f.recommendedAction, json(f.metrics), provider, by, isDemo()]);
  return r.id;
}
export async function insertComparable(run: Q, propertyId: string, c: Omit<Comparable, "id">) {
  await run("insert into comparable_properties (property_id, kind, label, area_basis, area_sqft, rate_per_sqft, observed_on, source_name, source_url, is_demo) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    [propertyId, c.kind, c.label, c.areaBasis, c.areaSqft, c.ratePerSqft, c.observedOn, c.sourceName, c.sourceUrl, isDemo()]);
}

export async function assemble(reportId: string, o: { expertReviewed?: boolean; run?: Q } = {}): Promise<{ content: ReportContent; propertyId: string }> {
  const run = o.run ?? q;
  const [r] = await run("select r.assumptions, r.summary_draft, r.summary_source, p.id as property_id, p.input from reports r join properties p on p.id = r.property_id where r.id = $1", [reportId]);
  if (!r) throw new Error("Report has no property yet");
  const property = r.input as PropertyInput;
  const findings = (await run("select * from research_findings where property_id = $1 order by created_at, id", [r.property_id])).map(toFinding);
  const comparables = (await run("select * from comparable_properties where property_id = $1 order by kind desc, observed_on desc", [r.property_id])).map(toComparable);
  const weights = resolveWeights(await run("select scheme, category, weight from score_categories") as never, property.type, property.objective);
  const content = buildReport({
    property, findings, comparables, assumptions: r.assumptions as Assumptions, weights, isDemo: isDemo(), expertReviewed: !!o.expertReviewed, now: new Date().toISOString(),
    // A generated summary is rebuilt from the evidence each time. Only edited or AI text is kept as written.
    summary: r.summary_source === "template" ? null : r.summary_draft,
  });
  return { content, propertyId: r.property_id };
}

/** Recomputes the free assessment and whether there is enough evidence to sell the full report. */
export async function refreshPreliminary(reportId: string, run: Q = q) {
  const { content } = await assemble(reportId, { run });
  const pre = toPreliminary(content);
  await run("update reports set preliminary = $2::text::jsonb, can_purchase = $3, preliminary_at = now() where id = $1", [reportId, json(pre), pre.canPurchase]);
  return pre;
}
