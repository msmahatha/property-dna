import { createHash } from "node:crypto";
import { z } from "zod";

const optional = z.string().trim().optional().transform((x) => x || undefined);
const schema = z.object({
  APP_MODE: z.enum(["demo", "production"]).default("demo"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  APP_SECRET: optional,
  DATABASE_URL: optional,
  LOCAL_DB_DIR: z.string().default(".data/db"),
  RAZORPAY_KEY_ID: optional, RAZORPAY_KEY_SECRET: optional, RAZORPAY_WEBHOOK_SECRET: optional,
  AI_API_KEY: optional, AI_BASE_URL: z.string().url().default("https://api.openai.com/v1"), AI_MODEL: optional, AI_VISION: z.enum(["true", "false"]).default("true"),
  RESEND_API_KEY: optional, EMAIL_FROM: z.string().default("PropertyDNA <reports@example.com>"),
  SUPABASE_URL: optional, SUPABASE_SERVICE_ROLE_KEY: optional, SUPABASE_BUCKET: z.string().default("documents"),
  LOCAL_FILES_DIR: z.string().default(".data/files"),
  GOOGLE_MAPS_EMBED_KEY: optional, CRON_SECRET: optional, SUPPORT_EMAIL: z.string().default("support@example.com"),
});
export type Env = z.infer<typeof schema>;

let cached: Env | null = null;
export function env(): Env {
  if (cached) return cached;
  const p = process.env, hosted = !!p.VERCEL;
  // On Vercel the database, address and scratch folder are filled in from what Vercel provides, unless they are set by hand.
  const e = schema.parse({
    ...p, DATABASE_URL: p.DATABASE_URL || p.POSTGRES_URL,
    APP_URL: p.APP_URL || (hosted ? `https://${p.VERCEL_PROJECT_PRODUCTION_URL || p.VERCEL_URL}` : undefined),
    LOCAL_DB_DIR: p.LOCAL_DB_DIR || (hosted ? "memory://" : undefined), LOCAL_FILES_DIR: p.LOCAL_FILES_DIR || (hosted ? "/tmp/propertydna-files" : undefined),
  });
  if (e.APP_MODE === "production") {
    const missing = (["APP_SECRET", "DATABASE_URL"] as const).filter((k) => !e[k]);
    if (missing.length) throw new Error(`APP_MODE=production needs ${missing.join(" and ")}`);
    if (e.APP_SECRET!.length < 32) throw new Error("APP_SECRET must be at least 32 characters");
  }
  // Demo records must never be paid for with real money.
  if (e.APP_MODE === "demo" && e.RAZORPAY_KEY_ID && !e.RAZORPAY_KEY_ID.startsWith("rzp_test_")) throw new Error("APP_MODE=demo accepts only Razorpay test keys (rzp_test_…)");
  return (cached = e);
}
export const isDemo = () => env().APP_MODE === "demo";
/** The built-in secret is public, so it is only for a demo on your own computer. A hosted demo without its own derives one from its private database link. */
export const secret = () => env().APP_SECRET ?? (env().DATABASE_URL ? createHash("sha256").update(`pdna|${env().DATABASE_URL}`).digest("hex") : "propertydna-local-demo-secret-not-for-production");
export const resetEnvForTests = () => { cached = null; };
