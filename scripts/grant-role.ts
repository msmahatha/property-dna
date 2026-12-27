import { getDb } from "../src/lib/db";
/** npm run admin:grant -- you@company.com administrator */
(async () => {
  const [email, role = "administrator"] = process.argv.slice(2);
  if (!email?.includes("@") || !["analyst", "administrator"].includes(role)) { console.error("Usage: npm run admin:grant -- <email> [administrator|analyst]"); process.exit(1); }
  const db = await getDb();
  const [p] = await db.q("insert into profiles (email) values ($1) on conflict (email) do update set email = excluded.email returning id", [email.toLowerCase()]);
  await db.q("insert into user_roles (user_id, role) values ($1, $2) on conflict do nothing", [p.id, role]);
  await db.q("insert into audit_logs (action, entity, entity_id, detail) values ('role_granted', 'profile', $1, $2::text::jsonb)", [p.id, JSON.stringify({ role, via: "command line" })]);
  await db.close(); console.log(`${email} is now ${role}. Sign in with that email.`);
})().catch((e) => { console.error(e.message); process.exit(1); });
