import { afterEach, expect, test } from "vitest";
import { cleanUrl } from "@/lib/db";
import { env, resetEnvForTests, secret } from "@/lib/env";
const before = { ...process.env };
afterEach(() => { process.env = { ...before }; resetEnvForTests(); });
test("settings the database server would refuse are removed from the link", () => {
  expect(cleanUrl("postgresql://u:p%40ss@h.example/db?sslmode=require&channel_binding=require&supa=x")).toBe("postgresql://u:p%40ss@h.example/db?sslmode=require");
});
test("a hosted demo fills in its address and never uses the public secret", () => {
  const local = secret(); resetEnvForTests();
  Object.assign(process.env, { VERCEL: "1", VERCEL_PROJECT_PRODUCTION_URL: "x.vercel.app", POSTGRES_URL: "postgresql://u:p@h/db", DATABASE_URL: "", APP_URL: "", APP_SECRET: "" });
  expect(env().APP_URL).toBe("https://x.vercel.app"); expect(env().DATABASE_URL).toContain("@h/db"); expect(env().LOCAL_DB_DIR).toBe("memory://"); expect(secret()).not.toBe(local);
});
