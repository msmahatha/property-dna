import { cleanUrl, getDb, migrate } from "../src/lib/db";
import { env } from "../src/lib/env";
/** Applies db/migrations to DATABASE_URL and stamps the database with its mode. */
(async () => {
  if (!env().DATABASE_URL) { console.log("No DATABASE_URL. The embedded local database migrates itself when the app starts."); return; }
  const { default: postgres } = await import("postgres");
  const sql = postgres(cleanUrl(env().DATABASE_URL!), { max: 1, prepare: false, onnotice: () => {} });
  const ran = await migrate({ q: async (t, p = []) => (await sql.unsafe(t, p as never[])) as never, exec: async (t) => { await sql.unsafe(t); }, tx: async () => { throw new Error("unused"); }, close: () => sql.end() });
  await sql.end();
  console.log(ran.length ? `Applied: ${ran.join(", ")}` : "Already up to date", `(mode: ${env().APP_MODE})`);
  const db = await getDb(); await db.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
