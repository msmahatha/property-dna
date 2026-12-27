import { json, q, tx, type Q } from "../db";
import { canTransition, type ReportStatus } from "../domain/lifecycle";
import { audit, track } from "../guard";
import { AppError } from "../http";
import { insertComparable, insertFinding, refreshPreliminary } from "../services/evidence";
import type { PropertyInput } from "../domain/types";
import { providersFor, STEPS, type ResearchContext, type Step } from "./providers";

export async function setStatus(run: Q, reportId: string, to: ReportStatus, actor: string | null = null) {
  const [r] = await run("select r.status, s.demo_key from reports r join analysis_sessions s on s.id = r.session_id where r.id = $1 for update of r", [reportId]);
  if (!r) throw new AppError(404, "Report not found.");
  if (r.status === to) return;
  if (!canTransition(r.status, to, !!r.demo_key)) throw new AppError(409, `A report can't move from ${r.status} to ${to}.`);
  const stamp = to === "delivered" ? ", delivered_at = now()" : to === "payment_confirmed" ? ", paid_at = now()" : "";
  await run(`update reports set status = $2${stamp} where id = $1`, [reportId, to]);
  await audit(actor, "status_changed", "report", reportId, { from: r.status, to }, run);
}

export async function queueResearch(run: Q, reportId: string) {
  for (const [i, s] of STEPS.entries())
    await run("insert into research_jobs (report_id, step, position, label) values ($1,$2,$3,$4) on conflict (report_id, step) do nothing", [reportId, s.step, i, s.label]);
}

const MAX_ATTEMPTS = 3;

/** Runs queued steps in order. Safe to call repeatedly and from several places: each step is claimed atomically. */
export async function runResearch(reportId: string): Promise<void> {
  for (;;) {
    const [job] = await q(`update research_jobs set status = 'running', started_at = now(), attempts = attempts + 1
      where id = (select id from research_jobs where report_id = $1 and (status = 'queued' or (status = 'running' and started_at < now() - interval '2 minutes')) and attempts < ${MAX_ATTEMPTS}
          and not exists (select 1 from research_jobs b where b.report_id = $1 and b.status = 'running' and b.started_at >= now() - interval '2 minutes')
        order by position limit 1 for update skip locked)
      returning id, step, attempts`, [reportId]);
    if (!job) return;
    try {
      if (job.step === "identify") await tx(async (t) => {
        const [r] = await t("select status from reports where id = $1", [reportId]);
        if (r.status === "submitted") await setStatus(t, reportId, "research_in_progress");
      });
      const { status, detail, outcome } = await runStep(reportId, job.step as Step);
      await q("update research_jobs set status = $2, detail = $3, outcome = $4::text::jsonb, finished_at = now() where id = $1", [job.id, status, detail, json(outcome)]);
    } catch (e) {
      console.error("research step failed", job.step, e);
      const final = job.attempts >= MAX_ATTEMPTS;
      await q("update research_jobs set status = $2, detail = $3 where id = $1", [job.id, final ? "failed" : "queued", final ? "This step failed. An analyst has been asked to look." : "Trying again"]);
      if (final && job.step === "preliminary") return;
    }
  }
}

async function runStep(reportId: string, step: Step): Promise<{ status: "completed" | "needs_analyst"; detail: string; outcome: Record<string, string> }> {
  const [r] = await q("select p.id as property_id, p.input, p.identity_status, s.id as session_id, s.demo_key from reports r join properties p on p.id = r.property_id join analysis_sessions s on s.id = r.session_id where r.id = $1", [reportId]);
  const ctx: ResearchContext = { property: r.input as PropertyInput, propertyId: r.property_id, sampleKey: r.demo_key };

  if (step === "identify") return r.identity_status === "verified"
    ? { status: "completed", detail: "Matched to a project record", outcome: {} }
    : { status: "needs_analyst", detail: "Recorded as you described it. Not yet matched to an official record.", outcome: {} };
  if (step === "costs") return { status: "completed", detail: ctx.property.totalPrice ? "Calculated from published rules" : "Needs a confirmed price and area", outcome: {} };
  if (step === "preliminary") {
    const pre = await refreshPreliminary(reportId);
    await tx((t) => setStatus(t, reportId, "preliminary_ready"));
    await track("preliminary_completed", { sessionId: r.session_id, props: { property_type: ctx.property.type } });
    return { status: "completed", detail: `${pre.coverage.covered} of ${pre.coverage.total} checks have evidence`, outcome: {} };
  }

  const enabled = new Set((await q<{ provider_key: string }>("select provider_key from research_sources where enabled")).map((x) => x.provider_key));
  const outcome: Record<string, string> = {}; let found = 0, unavailable = 0;
  for (const p of providersFor(step, ctx, enabled)) {
    const res = await p.run(ctx);
    if (res.state === "not_connected") { outcome[p.key] = res.reason; unavailable++; continue; }
    await tx(async (t) => {
      // Replacing this provider's rows makes a retried step safe.
      await t("delete from research_findings where property_id = $1 and provider_key = $2 and created_by is null and check_key = any(string_to_array($3, ','))", [ctx.propertyId, p.key, res.findings.map((f) => f.checkKey).join(",")]);
      for (const f of res.findings) await insertFinding(t, ctx.propertyId, p.key, f);
      if (res.comparables?.length) { await t("delete from comparable_properties where property_id = $1", [ctx.propertyId]); for (const c of res.comparables) await insertComparable(t, ctx.propertyId, c); }
    });
    outcome[p.key] = `${res.findings.length} findings`;
    found += res.findings.length + (res.comparables?.length ?? 0);
  }
  return unavailable
    ? { status: "needs_analyst", detail: `${found ? `${found} noted from your answers. ` : ""}${unavailable} ${unavailable === 1 ? "source needs" : "sources need"} an analyst`, outcome }
    : { status: "completed", detail: `${found} records found`, outcome };
}
