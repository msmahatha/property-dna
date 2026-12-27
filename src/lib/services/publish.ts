import { q, tx, json, type Q } from "../db";
import { reportSections } from "../domain/report";
import { sendEmail } from "../email";
import { env, isDemo } from "../env";
import { track } from "../guard";
import { AppError } from "../http";
import { setStatus } from "../research/runner";
import { assemble } from "./evidence";

/** Writes a new immutable version. Only a named reviewer makes a report "expert reviewed". */
export async function publishVersion(run: Q, reportId: string, reviewer: string | null, note: string | null) {
  const { content } = await assemble(reportId, { expertReviewed: !!reviewer, run });
  const [r] = await run("update reports set current_version = current_version + 1 where id = $1 returning current_version", [reportId]);
  const [v] = await run("insert into report_versions (report_id, version, content, change_note, expert_reviewed, reviewed_by, is_demo) values ($1,$2,$3::text::jsonb,$4,$5,$6,$7) returning id",
    [reportId, r.current_version, json(content), note, !!reviewer, reviewer, isDemo()]);
  for (const [i, s] of reportSections(content).entries()) await run("insert into report_sections (version_id, section_key, title, body, position) values ($1,$2,$3,$4,$5)", [v.id, s.key, s.title, s.body, i]);
  for (const c of content.score.categories) await run("insert into property_scores (version_id, category, weight, score, confidence, explanation) values ($1,$2,$3,$4,$5,$6)", [v.id, c.category, c.weight, c.score, c.confidence, c.explanation]);
  for (const f of content.risks) await run("insert into risk_assessments (version_id, finding_id, title, severity, financial_impact, recommended_action) values ($1,$2,$3,$4,$5,$6)", [v.id, f.id, f.title, f.severity, f.metrics.financialImpactNote ?? null, f.recommendedAction]);
  return r.current_version as number;
}

export async function announce(reportId: string) {
  const [r] = await q("select p.project_name, pr.email, s.id as session_id from reports r join analysis_sessions s on s.id = r.session_id join properties p on p.id = r.property_id join profiles pr on pr.id = s.user_id where r.id = $1", [reportId]);
  if (!r) return;
  await track("report_delivered", { sessionId: r.session_id });
  await sendEmail(r.email, `Your report on ${r.project_name} is ready`, [`Your PropertyDNA report on ${r.project_name} is ready to read.`, "You can download the PDF and ask follow-up questions from the same page."], { label: "Open report", href: `${env().APP_URL}/report/${reportId}` });
}

/**
 * After payment. Sample properties have a complete, fictional evidence set and are delivered at once, without any
 * claim of review. Everything else goes to an analyst.
 */
export async function afterPayment(run: Q, reportId: string): Promise<boolean> {
  const [s] = await run("select s.demo_key from reports r join analysis_sessions s on s.id = r.session_id where r.id = $1", [reportId]);
  await setStatus(run, reportId, "detailed_research");
  if (isDemo() && s.demo_key) {
    await publishVersion(run, reportId, null, "Sample report, not reviewed by an analyst");
    await setStatus(run, reportId, "completed");
    await setStatus(run, reportId, "delivered");
    return true;
  }
  await setStatus(run, reportId, "analyst_review");
  return false;
}

export async function approveAndDeliver(reportId: string, analyst: string, note: string | null) {
  await tx(async (t) => {
    const [r] = await t("select status from reports where id = $1 for update", [reportId]);
    if (!r) throw new AppError(404, "Report not found.");
    if (r.status === "correction_requested") await setStatus(t, reportId, "analyst_review", analyst);
    else if (r.status !== "analyst_review") throw new AppError(409, "Only a paid report in analyst review can be published.");
    await t("insert into analyst_reviews (report_id, analyst_id, decision, notes) values ($1,$2,'approved',$3)", [reportId, analyst, note]);
    await publishVersion(t, reportId, analyst, note);
    await setStatus(t, reportId, "completed", analyst);
    await setStatus(t, reportId, "delivered", analyst);
    await t("update support_requests set status = 'resolved', resolution = coalesce($2, 'A corrected report was published.') where report_id = $1 and kind = 'correction' and status = 'open'", [reportId, note]);
  });
  await announce(reportId);
}
