import { cookies } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import { hmac, safeEqual, sha256, sixDigits, token } from "./crypto";
import { q, tx, type Viewer } from "./db";
import { emailConfigured, sendEmail } from "./email";
import { env, isDemo } from "./env";
import { AppError } from "./http";
import { audit, rateLimit } from "./guard";

const SESSION = "pdna_session", GUEST = "pdna_guest";
export type Role = "customer" | "analyst" | "administrator";
export interface User { id: string; email: string; fullName: string | null; roles: Role[] }

const cookieOpts = (days: number) => ({ httpOnly: true, sameSite: "lax" as const, secure: env().APP_URL.startsWith("https"), path: "/", maxAge: days * 86400 });

export const currentUser = cache(async (): Promise<User | null> => {
  const t = (await cookies()).get(SESSION)?.value;
  if (!t) return null;
  const [r] = await q(`select p.id, p.email, p.full_name, coalesce(array_agg(r.role) filter (where r.role is not null), '{}') as roles
    from auth_sessions s join profiles p on p.id = s.user_id left join user_roles r on r.user_id = p.id
    where s.token_hash = $1 and s.expires_at > now() and p.erased_at is null group by p.id`, [sha256(t)]);
  return r ? { id: r.id, email: r.email, fullName: r.full_name, roles: r.roles } : null;
});

export async function viewer(): Promise<Viewer & { user: User | null }> {
  const user = await currentUser(), g = (await cookies()).get(GUEST)?.value;
  return { user, userId: user?.id ?? null, guestHash: g ? sha256(g) : null };
}
/** Creates a guest identity on first use, so nobody needs an account to start. */
export async function ensureGuest(): Promise<string> {
  const c = await cookies(), old = c.get(GUEST)?.value;
  const t = old ?? token();
  if (!old) c.set(GUEST, t, cookieOpts(30));
  return sha256(t);
}

export async function requireUser(): Promise<User> {
  const u = await currentUser();
  if (!u) throw new AppError(401, "Sign in to continue.", "sign_in");
  return u;
}
export const isStaff = (u: User | null) => !!u && u.roles.some((r) => r !== "customer");
export const isAdmin = (u: User | null) => !!u && u.roles.includes("administrator");
/** For staff pages and actions. Everything under /admin calls one of these on the server. */
export async function requireStaff(): Promise<User> {
  const u = await currentUser();
  if (!u) redirect("/sign-in?next=/admin");
  if (!isStaff(u)) redirect("/dashboard");
  return u;
}
export async function requireAdmin(): Promise<User> {
  const u = await requireStaff();
  if (!isAdmin(u)) redirect("/admin");
  return u;
}

export async function requestCode(email: string, ip: string): Promise<{ demoCode?: string }> {
  await rateLimit(`otp:ip:${ip}`, 20, 3600);
  await rateLimit(`otp:email:${email}`, 5, 900);
  if (!emailConfigured() && !isDemo()) throw new AppError(503, "Sign-in emails are not set up yet. Contact support.", "email_unavailable");
  const code = sixDigits();
  await q("insert into login_codes (email, code_hash, expires_at) values ($1, $2, now() + interval '10 minutes')", [email, hmac(`${email}|${code}`)]);
  const sent = await sendEmail(email, `${code} is your PropertyDNA code`, [`Your sign-in code is ${code}. It works for 10 minutes.`, "If you didn't ask for this, you can ignore it."]);
  if (sent) return {};
  if (!isDemo()) throw new AppError(502, "We couldn't send the code. Try again in a minute.");
  // Demo without email: show the code on screen. Staff codes stay in the server log unless this is a local dev server.
  const staff = await q("select 1 from profiles p join user_roles r on r.user_id = p.id where p.email = $1 and r.role <> 'customer'", [email]);
  return staff.length && process.env.NODE_ENV === "production" && process.env.E2E_SHOW_STAFF_CODES !== "1" ? {} : { demoCode: code };
}

export async function verifyCode(email: string, code: string, acceptedTerms: boolean, ip: string): Promise<User> {
  await rateLimit(`otp-check:ip:${ip}`, 40, 900);
  const c = await cookies(), guest = c.get(GUEST)?.value;
  const bad = new AppError(400, "That code isn't right or has expired. Check it, or ask for a new one.", "bad_code");
  const [row] = await q("update login_codes set attempts = attempts + 1 where id = (select id from login_codes where email = $1 and consumed_at is null and expires_at > now() order by created_at desc limit 1) returning id, code_hash, attempts", [email]);
  if (!row || row.attempts > 5 || !safeEqual(row.code_hash, hmac(`${email}|${code}`))) throw bad;
  const t = token();
  const id = await tx(async (t1) => {
    const used = await t1("update login_codes set consumed_at = now() where id = $1 and consumed_at is null returning id", [row.id]);
    if (!used.length) throw bad;
    const [p] = await t1("insert into profiles (email, terms_accepted_at) values ($1, case when $2::boolean then now() end) on conflict (email) do update set terms_accepted_at = coalesce(profiles.terms_accepted_at, excluded.terms_accepted_at) returning id, terms_accepted_at", [email, acceptedTerms]);
    if (!p.terms_accepted_at) throw new AppError(400, "Accept the terms and privacy policy to create your account.", "terms");
    await t1("insert into user_roles (user_id, role) values ($1, 'customer') on conflict do nothing", [p.id]);
    await t1("insert into auth_sessions (user_id, token_hash, expires_at) values ($1, $2, now() + interval '30 days')", [p.id, sha256(t)]);
    if (guest) await t1("update analysis_sessions set user_id = $1, guest_token_hash = null where user_id is null and guest_token_hash = $2", [p.id, sha256(guest)]);
    await audit(p.id, "signed_in", "profile", p.id, {}, t1);
    return p.id as string;
  });
  c.set(SESSION, t, cookieOpts(30));
  c.delete(GUEST);
  const roles = (await q<{ role: Role }>("select role from user_roles where user_id = $1", [id])).map((r) => r.role);
  return { id, email, fullName: null, roles };
}
export async function signOut() {
  const c = await cookies(), t = c.get(SESSION)?.value;
  if (t) await q("delete from auth_sessions where token_hash = $1", [sha256(t)]);
  c.delete(SESSION);
}
