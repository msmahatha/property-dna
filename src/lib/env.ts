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
  const e = schema.parse(process.env);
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
export const secret = () => env().APP_SECRET ?? "propertydna-local-demo-secret-not-for-production";
export const resetEnvForTests = () => { cached = null; };
