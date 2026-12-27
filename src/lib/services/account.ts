import { q, tx } from "../db";
import { audit } from "../guard";
import { AppError } from "../http";
import { deleteFile } from "../storage";

async function removeSessions(where: string, params: unknown[]) {
  const docs = await q<{ storage_key: string }>(`select d.storage_key from uploaded_documents d join analysis_sessions s on s.id = d.session_id where ${where}`, params);
  for (const d of docs) await deleteFile(d.storage_key).catch((e) => console.error("file delete failed", e));
  return (await q(`delete from analysis_sessions s where ${where} returning s.id`, params)).length;
}

/** Deletes a customer's conversations, files and reports. Payment records stay, without a name, because tax law requires them. */
export async function eraseAccount(userId: string, actor: string) {
  const roles = await q("select 1 from user_roles where user_id = $1 and role <> 'customer'", [userId]);
  if (roles.length) throw new AppError(409, "Remove staff roles before erasing this account.");
  await removeSessions("s.user_id = $1", [userId]);
  await tx(async (t) => {
    await t("delete from testimonials where user_id = $1", [userId]);
    await t("delete from login_codes where email = (select email from profiles where id = $1)", [userId]);
    await t("update support_requests set email = 'erased', phone = null, subject = 'Erased', message = 'Erased', status = 'resolved' where user_id = $1", [userId]);
    await t("delete from auth_sessions where user_id = $1", [userId]);
    await t("update profiles set email = 'erased-' || id || '@invalid', full_name = null, phone = null, city = null, marketing_consent = false, erased_at = now() where id = $1", [userId]);
    await audit(actor, "account_erased", "profile", userId, {}, t);
  });
}

/** Run daily. Guest conversations go after 30 idle days. */
export async function applyRetention() {
  const guests = await removeSessions("s.user_id is null and s.last_active_at < now() - interval '30 days'", []);
  await q("delete from login_codes where created_at < now() - interval '1 day'");
  await q("delete from auth_sessions where expires_at < now()");
  await q("delete from rate_limits where window_ends_at < now()");
  await q("delete from analytics_events where created_at < now() - interval '13 months'");
  // A conversation left unfinished for a day counts as abandoned, once.
  await q(`insert into analytics_events (name, session_id, is_demo) select 'conversation_abandoned', s.id, s.is_demo from analysis_sessions s
    where s.stage <> 'submitted' and s.last_active_at < now() - interval '1 day' and not exists (select 1 from analytics_events e where e.session_id = s.id and e.name = 'conversation_abandoned')`);
  return { guests };
}
