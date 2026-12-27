/**
 * One small query interface over two drivers: postgres.js when DATABASE_URL is set (Supabase or any PostgreSQL),
 * and embedded PGlite otherwise, so the app runs locally with nothing installed.
 */
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { env } from "./env";

export type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
export interface Q { <T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]> }
export interface Database { q: Q; tx<T>(fn: (q: Q) => Promise<T>): Promise<T>; exec(sql: string): Promise<void>; close(): Promise<void> }

const MIGRATIONS = path.join(process.cwd(), "db", "migrations");

/** Hosting services add settings to the link for other drivers. This one would pass them to the server, which refuses them. */
export const cleanUrl = (raw: string) => { const u = new URL(raw); for (const k of [...u.searchParams.keys()]) if (!["sslmode", "options"].includes(k)) u.searchParams.delete(k); return u.toString(); };

async function openPostgres(url: string): Promise<Database> {
  const { default: postgres } = await import("postgres");
  // prepare:false keeps this compatible with Supabase's transaction pooler.
  const sql = postgres(cleanUrl(url), { prepare: false, max: 5, idle_timeout: 20, onnotice: () => {}, types: { bigint: { to: 20, from: [20], parse: (x: string) => Number(x), serialize: (x: number) => String(x) } } });
  type Runner = { unsafe: typeof sql.unsafe };
  const wrap = (s: Runner): Q => async (text, params = []) => (await s.unsafe(text, params as never[])) as never;
  return { q: wrap(sql), tx: (fn) => sql.begin((t) => fn(wrap(t as unknown as Runner))) as never, exec: async (t) => { await sql.unsafe(t); }, close: () => sql.end() };
}

async function openLocal(dir: string): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  if (dir !== "memory://") mkdirSync(path.dirname(path.resolve(dir)), { recursive: true });
  const pg = await PGlite.create(dir);
  const wrap = (c: { query: typeof pg.query }): Q => async (text, params = []) => (await c.query(text, params as never[])).rows as never;
  return { q: wrap(pg), tx: (fn) => pg.transaction((t) => fn(wrap(t as never))) as never, exec: async (t) => { await pg.exec(t); }, close: () => pg.close() };
}

export async function migrate(db: Database): Promise<string[]> {
  await db.exec("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
  const done = new Set((await db.q<{ name: string }>("select name from schema_migrations")).map((r) => r.name));
  const ran: string[] = [];
  for (const name of readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(name)) continue;
    const text = readFileSync(path.join(MIGRATIONS, name), "utf8");
    await db.exec(`begin;\n${text}\ninsert into schema_migrations (name) values ('${name}');\ncommit;`);
    ran.push(name);
  }
  await stampMode(db);
  return ran;
}

/** A database belongs to one mode for life. Opening it in the other mode stops the app. */
async function stampMode(db: Database) {
  const mode = env().APP_MODE;
  await db.q("insert into app_settings (key, value) values ('mode', to_jsonb($1::text)) on conflict (key) do nothing", [mode]);
  const [row] = await db.q<{ mode: string }>("select value #>> '{}' as mode from app_settings where key = 'mode'");
  if (row.mode !== mode) throw new Error(`This database is in ${row.mode} mode but APP_MODE=${mode}. Use a separate database for each mode.`);
}

const g = globalThis as unknown as { __pdna_db?: Promise<Database> };

export function getDb(): Promise<Database> {
  return (g.__pdna_db ??= (async () => {
    const url = env().DATABASE_URL;
    const db = url ? await openPostgres(url) : await openLocal(env().LOCAL_DB_DIR);
    if (url) await stampMode(db); // hosted databases are migrated on deploy, with npm run db:migrate
    else await migrate(db);
    if (env().APP_MODE === "demo") await (await import("./demo/seed")).seedDemo(db);
    return db;
  })().catch((e) => { g.__pdna_db = undefined; throw e; }));
}
export function setDbForTests(db: Database | undefined) { g.__pdna_db = db ? Promise.resolve(db) : undefined; }

/** Server-side access. Callers must have checked authorisation. */
export const q: Q = async (sql, params) => (await getDb()).q(sql, params);
export const tx = async <T>(fn: (q: Q) => Promise<T>) => (await getDb()).tx(fn);

export interface Viewer { userId: string | null; guestHash: string | null }
/** Customer reads. Runs as a restricted database role, so row level security decides what is visible. */
export async function asCustomer<T>(viewer: Viewer, fn: (q: Q) => Promise<T>): Promise<T> {
  return tx(async (t) => {
    await t("select set_config('app.user_id', $1, true), set_config('app.guest_hash', $2, true)", [viewer.userId ?? "", viewer.guestHash ?? ""]);
    await t("set local role propertydna_customer");
    return fn(t);
  });
}
export const json = (x: unknown) => JSON.stringify(x);
