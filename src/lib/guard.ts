import { q, json, type Q } from "./db";
import { sha256 } from "./crypto";
import { isDemo, secret } from "./env";
import { AppError } from "./http";

/** Fixed-window limiter in the database, so it holds across serverless instances. */
export async function rateLimit(bucket: string, max: number, seconds: number) {
  const [r] = await q<{ hits: number }>(
    `insert into rate_limits (bucket, hits, window_ends_at) values ($1, 1, now() + make_interval(secs => $2))
     on conflict (bucket) do update set
       hits = case when rate_limits.window_ends_at < now() then 1 else rate_limits.hits + 1 end,
       window_ends_at = case when rate_limits.window_ends_at < now() then excluded.window_ends_at else rate_limits.window_ends_at end
     returning hits`, [bucket, seconds]);
  if (r.hits > max) throw new AppError(429, "Too many attempts. Wait a few minutes and try again.", "rate_limited");
}

const SENSITIVE = /email|phone|token|code|secret|password|address|pin/i;
export const redact = (d: Record<string, unknown>) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, SENSITIVE.test(k) ? "[redacted]" : v]));

export async function audit(actor: string | null, action: string, entity: string, entityId: string | null, detail: Record<string, unknown> = {}, run: Q = q) {
  await run("insert into audit_logs (actor_id, action, entity, entity_id, detail) values ($1,$2,$3,$4,$5::text::jsonb)", [actor, action, entity, entityId, json(redact(detail))]);
}

export const EVENTS = ["landing_viewed","analysis_started","details_submitted","conversation_abandoned","preliminary_completed","sample_viewed","pricing_viewed","checkout_started","payment_completed","payment_failed","report_delivered","report_downloaded","question_asked","refund_requested","testimonial_submitted"] as const;
export type EventName = (typeof EVENTS)[number];
/** Only these properties are ever stored: no names, documents, addresses or free text. */
const ALLOWED = new Set(["state", "city", "property_type", "amount_inr", "provider"]);

export async function track(name: EventName, o: { sessionId?: string; visitor?: string; props?: Record<string, unknown> } = {}) {
  try {
    const props = Object.fromEntries(Object.entries(o.props ?? {}).filter(([k]) => ALLOWED.has(k)));
    await q("insert into analytics_events (name, visitor_hash, session_id, props, is_demo) values ($1,$2,$3,$4::text::jsonb,$5)", [name, o.visitor ?? null, o.sessionId ?? null, json(props), isDemo()]);
  } catch (e) { console.error("analytics", e); }
}
/** Daily rotating hash. Counts visitors without a cookie and cannot be followed from one day to the next. */
export const visitorHash = (ip: string, ua: string) => sha256(`${secret()}|${new Date().toISOString().slice(0, 10)}|${ip}|${ua}`).slice(0, 32);
