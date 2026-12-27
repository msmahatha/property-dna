import type { Database } from "../db";

export const DEMO_STAFF = { administrator: "admin@demo.propertydna.test", analyst: "analyst@demo.propertydna.test" } as const;

/** Creates the two demo staff accounts. Refuses to run on a production database. */
export async function seedDemo(db: Database) {
  const [m] = await db.q<{ mode: string }>("select value #>> '{}' as mode from app_settings where key = 'mode'");
  if (m?.mode !== "demo") throw new Error("Demo data can only be seeded into a demo database");
  for (const [role, email] of Object.entries(DEMO_STAFF)) {
    const [p] = await db.q<{ id: string }>("insert into profiles (email, full_name, terms_accepted_at) values ($1, $2, now()) on conflict (email) do update set email = excluded.email returning id", [email, role === "analyst" ? "Demo Analyst" : "Demo Administrator"]);
    await db.q("insert into user_roles (user_id, role) values ($1, $2) on conflict do nothing", [p.id, role]);
  }
  const { DEMO } = await import("./fixtures");
  const [n] = await db.q<{ n: number }>("select count(*)::int as n from property_projects");
  if (n.n === 0) for (const d of DEMO) {
    const loc = d.raw.location as { state: string; city: string; locality: string };
    const [dev] = await db.q<{ id: string }>("insert into developers (name, legal_entity, is_demo) values ($1, $2, true) returning id", [d.raw.developer, `${d.raw.developer} (fictional)`]);
    await db.q("insert into property_projects (developer_id, name, state, city, locality, is_demo) values ($1,$2,$3,$4,$5,true)", [dev.id, d.raw.project, loc.state, loc.city, loc.locality]);
  }
}
