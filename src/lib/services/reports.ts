import { asCustomer, q, type Viewer } from "../db";
import type { Preliminary, ReportContent } from "../domain/report";
import type { ReportStatus } from "../domain/lifecycle";
import { notFound } from "../http";

export interface ReportHead { id: string; sessionId: string; status: ReportStatus; canPurchase: boolean; preliminary: Preliminary | null; projectName: string | null; jobs: { step: string; label: string; status: string; detail: string | null }[] }

export async function reportHead(v: Viewer, id: string): Promise<ReportHead> {
  return asCustomer(v, async (t) => {
    const [r] = await t("select r.id, r.session_id, r.status, r.can_purchase, r.preliminary, p.project_name from reports r left join properties p on p.id = r.property_id where r.id = $1", [id]);
    if (!r) throw notFound();
    const jobs = await t("select step, label, status, detail from research_jobs where report_id = $1 order by position", [id]);
    return { id: r.id, sessionId: r.session_id, status: r.status, canPurchase: r.can_purchase, preliminary: r.preliminary, projectName: r.project_name, jobs: jobs as ReportHead["jobs"] };
  });
}

export interface PaidReport { content: ReportContent; version: number; publishedAt: string; changeNote: string | null; reviewed: boolean }
/** Reads through row level security: without a live entitlement the version rows do not exist for this viewer. */
export async function paidReport(v: Viewer, id: string): Promise<PaidReport | null> {
  const [r] = await asCustomer(v, (t) => t("select version, content, published_at, change_note, expert_reviewed from report_versions where report_id = $1 order by version desc limit 1", [id]));
  return r ? { content: r.content, version: r.version, publishedAt: new Date(r.published_at).toISOString(), changeNote: r.change_note, reviewed: r.expert_reviewed } : null;
}

/** Typical time from payment to delivery, from real deliveries. Null until there are enough to say. */
export async function turnaroundHours(): Promise<number | null> {
  const [r] = await q("select count(*)::int as n, percentile_cont(0.5) within group (order by extract(epoch from delivered_at - paid_at) / 3600)::float as h from reports r join analysis_sessions s on s.id = r.session_id where delivered_at is not null and paid_at is not null and s.demo_key is null and current_version = 1");
  return r.n >= 5 ? Math.max(1, Math.round(r.h)) : null;
}
