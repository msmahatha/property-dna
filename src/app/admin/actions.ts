"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { z } from "zod";
import { draftSummary } from "@/lib/ai/assistant";
import { requireAdmin, requireStaff, type User } from "@/lib/auth";
import { sha256 } from "@/lib/crypto";
import { json, q, tx } from "@/lib/db";
import { checkByKey } from "@/lib/domain/checks";
import { templateSummary } from "@/lib/domain/report";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { audit } from "@/lib/guard";
import { AppError } from "@/lib/http";
import { eraseAccount } from "@/lib/services/account";
import { assemble, insertComparable, insertFinding, refreshPreliminary } from "@/lib/services/evidence";
import { decideRefund, reconcile } from "@/lib/services/payments";
import { approveAndDeliver } from "@/lib/services/publish";
import { MAX_FILE, putFile, sniff } from "@/lib/storage";

export interface Result { ok?: string; error?: string }
type Guard = () => Promise<User>;

async function run(guard: Guard, fd: FormData, fn: (u: User, d: Record<string, string>) => Promise<string>): Promise<Result> {
  try {
    const u = await guard(), d = Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string").map(([k, v]) => [k, (v as string).trim()]));
    const ok = await fn(u, d); revalidatePath("/admin", "layout"); return { ok };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof AppError) return { error: e.message };
    if (e instanceof z.ZodError) return { error: e.issues.map((i) => `${i.path.join(" ") || "Form"}: ${i.message}`).join(". ") };
    console.error(e); return { error: "That didn't work. Nothing was saved." };
  }
}
const id = z.string().uuid();
const link = z.string().url("Enter a full web address").refine((u) => /^https?:/.test(u), "Use an http or https address").or(z.literal("")).optional();
const optNum = z.string().optional().transform((s) => (s ? Number(s.replace(/,/g, "")) : undefined)).pipe(z.number().min(-100).max(1e11).optional());

/** Analysts may change evidence before and during review. A published version never changes: edits go into the next one. */
async function editable(reportId: string) {
  const [r] = await q("select status, property_id from reports where id = $1", [id.parse(reportId)]);
  if (!r?.property_id) throw new AppError(404, "This report has no confirmed property yet.");
  if (["completed", "delivered", "refunded"].includes(r.status)) throw new AppError(409, "This report is closed. It reopens when the customer asks for a correction.");
  return r as { status: string; property_id: string };
}

const finding = z.object({
  report_id: id, finding_id: id.optional().or(z.literal("")), check_key: z.string().min(1), title: z.string().min(5).max(160), description: z.string().min(5).max(1500), evidence: z.string().min(5).max(1500),
  polarity: z.enum(["positive", "neutral", "concern"]), severity: z.enum(["critical", "high", "medium", "low", "informational"]), claim_type: z.enum(["record", "allegation", "confirmed_order", "calculation", "statement"]),
  status: z.enum(["verified", "partially_verified", "user_provided", "unverified", "conflicting", "unavailable", "not_applicable"]), confidence: z.enum(["high", "medium", "low"]),
  source_name: z.string().min(2).max(160), source_url: link, document_id: id.optional().or(z.literal("")), retrieved_on: z.string().date(), action: z.string().max(600).default(""),
  monthly_rent: optNum, appreciation: optNum, impact: optNum, impact_note: z.string().max(160).optional(), stage: z.enum(["", "proposed", "approved", "under_construction", "operational"]).optional(),
});
export async function saveFinding(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => {
    const f = finding.parse(d), r = await editable(f.report_id), check = checkByKey(f.check_key);
    if (!check) throw new AppError(400, "Choose a check.");
    if (["verified", "partially_verified"].includes(f.status) && !f.source_url && !f.document_id) throw new AppError(400, "A verified finding needs a source link or an evidence file.");
    if (f.claim_type === "allegation" && f.status === "verified" && f.severity === "critical") throw new AppError(400, "An allegation can't be a verified critical concern. Use the confirmed order, or lower the severity.");
    if (f.polarity === "concern" && ["critical", "high", "medium"].includes(f.severity) && !f.action) throw new AppError(400, "Tell the buyer what to do about this concern.");
    if (f.document_id && !(await q("select 1 from uploaded_documents d join reports r on r.session_id = d.session_id where d.id = $1 and r.id = $2", [f.document_id, f.report_id])).length) throw new AppError(400, "That file belongs to another report.");
    const row = { category: check.category, checkKey: f.check_key, title: f.title, description: f.description, polarity: f.polarity, claimType: f.claim_type, sourceName: f.source_name, sourceUrl: f.source_url || null, documentId: f.document_id || null, retrievedAt: `${f.retrieved_on}T06:00:00.000Z`, evidence: f.evidence, confidence: f.confidence, status: f.status, severity: f.polarity === "concern" ? f.severity : "informational" as const, recommendedAction: f.action, metrics: { ...(f.monthly_rent !== undefined && { monthlyRent: f.monthly_rent }), ...(f.appreciation !== undefined && { historicalAppreciationPct: f.appreciation }), ...(f.impact !== undefined && { financialImpactInr: f.impact }), ...(f.impact_note && { financialImpactNote: f.impact_note }), ...(f.stage && { infrastructureStage: f.stage }) } };
    await tx(async (t) => {
      if (f.finding_id) await t("delete from research_findings where id = $1 and property_id = $2", [f.finding_id, r.property_id]);
      const nid = await insertFinding(t, r.property_id, "analyst", row, u.id);
      await audit(u.id, f.finding_id ? "finding_edited" : "finding_added", "report", f.report_id, { finding: nid, title: f.title }, t);
    });
    return "Finding saved";
  });
}
export async function removeFinding(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => { const r = await editable(d.report_id); await q("delete from research_findings where id = $1 and property_id = $2", [id.parse(d.finding_id), r.property_id]); await audit(u.id, "finding_removed", "report", d.report_id, { finding: d.finding_id }); return "Finding removed"; });
}
const comp = z.object({ report_id: id, kind: z.enum(["asking", "registered"]), label: z.string().min(3).max(160), area_basis: z.enum(["carpet", "built_up", "super_built_up", "plot"]), area: z.coerce.number().positive().max(1e8), rate: z.coerce.number().positive().max(1e6), observed_on: z.string().date(), source_name: z.string().min(2).max(160), source_url: link });
export async function addComparable(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => { const c = comp.parse(d), r = await editable(c.report_id); await insertComparable(q, r.property_id, { kind: c.kind, label: c.label, areaBasis: c.area_basis, areaSqft: c.area, ratePerSqft: c.rate, observedOn: c.observed_on, sourceName: c.source_name, sourceUrl: c.source_url || null }); await audit(u.id, "comparable_added", "report", c.report_id, { label: c.label }); return "Comparable added"; });
}
export async function removeComparable(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => { const r = await editable(d.report_id); await q("delete from comparable_properties where id = $1 and property_id = $2", [id.parse(d.comparable_id), r.property_id]); await audit(u.id, "comparable_removed", "report", d.report_id); return "Comparable removed"; });
}
const assume = z.object({ report_id: id, monthlyMaintenance: optNum, annualPropertyTax: optNum, vacancyPct: optNum, parkingCharge: optNum, clubhouseCharge: optNum, maintenanceDeposit: optNum, otherLabel: z.string().max(80).optional(), otherAmount: optNum, downside: optNum, conservative: optNum, moderate: optNum, optimistic: optNum, isRural: z.string().optional() });
export async function saveAssumptions(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => {
    const { report_id, otherLabel, otherAmount, downside, conservative, moderate, optimistic, isRural, ...rest } = assume.parse(d); await editable(report_id);
    const growth = Object.fromEntries(Object.entries({ downside, conservative, moderate, optimistic }).filter(([, v]) => v !== undefined));
    const [cur] = await q("select assumptions from reports where id = $1", [report_id]);
    const others = (cur.assumptions.otherCharges ?? []).filter((o: { label: string }) => o.label !== otherLabel);
    if (otherLabel && otherAmount) others.push({ label: otherLabel, amount: otherAmount });
    await q("update reports set assumptions = $2::text::jsonb where id = $1", [report_id, json({ ...rest, growth, isRural: isRural === "on", otherCharges: others })]);
    await audit(u.id, "assumptions_saved", "report", report_id); return "Assumptions saved";
  });
}
export async function uploadEvidence(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => {
    await editable(d.report_id); const file = fd.get("file");
    if (!(file instanceof File) || !file.size) throw new AppError(400, "Choose a file.");
    if (file.size > MAX_FILE) throw new AppError(413, "That file is over 10 MB.");
    const data = Buffer.from(await file.arrayBuffer()), kind = sniff(data); if (!kind) throw new AppError(415, "Only PDF, JPG and PNG files work here.");
    const [r] = await q("select session_id from reports where id = $1", [d.report_id]), key = `${r.session_id}/${randomUUID()}.${kind.ext}`;
    await putFile(key, data, kind.mime);
    await q("insert into uploaded_documents (session_id, uploaded_by, purpose, file_name, mime_type, size_bytes, storage_key, sha256, extraction_status) values ($1,$2,'evidence',$3,$4,$5,$6,$7,'confirmed')", [r.session_id, u.id, file.name.slice(-100), kind.mime, data.length, key, sha256(data)]);
    await audit(u.id, "evidence_uploaded", "report", d.report_id); return "File added";
  });
}
export async function assignReport(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => {
    const to = d.analyst_id || null;
    if (to && !(await q("select 1 from user_roles where user_id = $1 and role in ('analyst','administrator')", [id.parse(to)])).length) throw new AppError(400, "Choose an analyst.");
    await q("update reports set assigned_to = $2 where id = $1", [id.parse(d.report_id), to]); await audit(u.id, "report_assigned", "report", d.report_id, { to }); return "Assigned";
  });
}
export async function saveSummary(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => {
    const rid = id.parse(d.report_id); await editable(rid); const { content } = await assemble(rid);
    let text = d.summary ?? "", source = "analyst";
    if (d.intent === "template") { text = templateSummary(content); source = "template"; }
    if (d.intent === "ai") { const a = await draftSummary(content); if (!a) throw new AppError(502, "The AI draft was unavailable, or used figures that aren't in the report. Nothing was changed."); text = a; source = "ai"; }
    if (text.length < 20 || text.length > 2000) throw new AppError(400, "Write between 20 and 2,000 characters.");
    await q("update reports set summary_draft = $2, summary_source = $3 where id = $1", [rid, text, source]); await audit(u.id, "summary_saved", "report", rid, { source }); return source === "ai" ? "AI draft added. Read it before you publish." : "Summary saved";
  });
}
export async function refreshAssessment(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => {
    const rid = id.parse(d.report_id), r = await editable(rid); if (!["preliminary_ready", "awaiting_payment"].includes(r.status)) throw new AppError(409, "The free assessment can only be updated before payment.");
    const [b] = await q("select r.can_purchase, p.project_name, pr.email from reports r join properties p on p.id = r.property_id join analysis_sessions s on s.id = r.session_id left join profiles pr on pr.id = s.user_id where r.id = $1", [rid]);
    const pre = await refreshPreliminary(rid); await audit(u.id, "assessment_updated", "report", rid, { can_purchase: pre.canPurchase });
    if (pre.canPurchase && !b.can_purchase && b.email) await sendEmail(b.email, `More evidence on ${b.project_name}`, [`We now have enough evidence to offer the full report on ${b.project_name}. Your free assessment has been updated.`], { label: "View assessment", href: `${env().APP_URL}/analysis/${rid}` });
    return pre.canPurchase ? "Updated. The customer can now buy the report." : `Updated. Still not for sale: ${pre.blockedReason}`;
  });
}
export async function publish(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => {
    if (d.reviewed !== "on") throw new AppError(400, "Confirm that you have reviewed every finding."); const rid = id.parse(d.report_id);
    const { content } = await assemble(rid); if (!content.findings.length) throw new AppError(409, "Add evidence before publishing.");
    await approveAndDeliver(rid, u.id, d.note || null); return "Published and delivered";
  });
}
export async function savePrice(_: Result, fd: FormData) {
  return run(requireAdmin, fd, async (u, d) => { const n = z.coerce.number().int().min(1).max(100000).parse(d.amount); await q("update pricing_plans set amount_inr = $2, active = $3 where code = 'complete' and id = $1", [id.parse(d.plan_id), n, d.active === "on"]); await audit(u.id, "price_changed", "pricing_plan", d.plan_id, { amount_inr: n }); return "Price saved. Open orders keep the old price."; });
}
const CATS = ["developer", "legal", "price", "location", "construction", "investment", "liquidity"] as const;
export async function saveWeights(_: Result, fd: FormData) {
  return run(requireAdmin, fd, async (u, d) => {
    const scheme = z.string().regex(/^(default|type:[a-z_]+(\|objective:[a-z_]+)?|objective:[a-z_]+)$/).parse(d.scheme), w = CATS.map((c) => z.coerce.number().int().min(0).max(100).parse(d[c]));
    const sum = w.reduce((a, b) => a + b, 0); if (sum !== 100) throw new AppError(400, `Weights must add up to 100. These add up to ${sum}.`);
    await tx(async (t) => { for (const [i, c] of CATS.entries()) await t("insert into score_categories (scheme, category, weight) values ($1,$2,$3) on conflict (scheme, category) do update set weight = excluded.weight", [scheme, c, w[i]]); await audit(u.id, "weights_changed", "score_scheme", scheme, { weights: w.join("/") }, t); }); return "Weights saved. They apply to reports published from now on.";
  });
}
export async function toggleSource(_: Result, fd: FormData) {
  return run(requireAdmin, fd, async (u, d) => { await q("update research_sources set enabled = not enabled where id = $1", [id.parse(d.source_id)]); await audit(u.id, "source_toggled", "research_source", d.source_id); return "Saved"; });
}
export async function decideTestimonial(_: Result, fd: FormData) {
  return run(requireAdmin, fd, async (u, d) => {
    const st = z.enum(["approved", "rejected"]).parse(d.decision), ev = d.benefit_evidence || null;
    // A savings claim is shown only when the evidence behind it has been recorded.
    await q("update testimonials set status = $2, benefit_evidence = coalesce($3, benefit_evidence) where id = $1", [id.parse(d.testimonial_id), st, ev]); await audit(u.id, `testimonial_${st}`, "testimonial", d.testimonial_id); return st === "approved" ? "Approved" : "Rejected";
  });
}
export async function refundDecision(_: Result, fd: FormData) { return run(requireAdmin, fd, async (u, d) => { await decideRefund(id.parse(d.refund_id), u.id, d.decision === "approve", d.note ?? ""); return d.decision === "approve" ? "Refund sent" : "Refund declined"; }); }
export async function reconcileOrder(_: Result, fd: FormData) { return run(requireAdmin, fd, async (u, d) => reconcile(id.parse(d.order_id), u.id)); }
export async function resolveSupport(_: Result, fd: FormData) {
  return run(requireStaff, fd, async (u, d) => { const note = z.string().min(3).max(1000).parse(d.resolution); await q("update support_requests set status = 'resolved', resolution = $2 where id = $1 and kind in ('support','callback')", [id.parse(d.request_id), note]); await audit(u.id, "support_resolved", "support_request", d.request_id); return "Resolved"; });
}
export async function eraseUser(_: Result, fd: FormData) {
  return run(requireAdmin, fd, async (u, d) => {
    const [p] = await q("select email, deletion_requested_at from profiles where id = $1", [id.parse(d.user_id)]); if (!p?.deletion_requested_at) throw new AppError(409, "This customer hasn't asked for deletion.");
    if (d.confirm !== "ERASE") throw new AppError(400, "Type ERASE to confirm.");
    await eraseAccount(d.user_id, u.id); await sendEmail(p.email, "Your PropertyDNA account has been deleted", ["Your account, conversations, files and reports have been deleted. We keep payment records without your name, because tax law requires them."]); return "Account erased";
  });
}
export async function setRole(_: Result, fd: FormData) {
  return run(requireAdmin, fd, async (u, d) => {
    const role = z.enum(["analyst", "administrator"]).parse(d.role), uid = id.parse(d.user_id); if (uid === u.id && role === "administrator") throw new AppError(409, "You can't change your own administrator role.");
    const had = await q("delete from user_roles where user_id = $1 and role = $2 returning id", [uid, role]); if (!had.length) await q("insert into user_roles (user_id, role, granted_by) values ($1,$2,$3)", [uid, role, u.id]);
    await audit(u.id, had.length ? "role_removed" : "role_granted", "profile", uid, { role }); return had.length ? "Role removed" : "Role granted";
  });
}
