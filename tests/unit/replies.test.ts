import { expect, test } from "vitest";
import { indianMobile } from "@/lib/intake/callback";
import { QUESTIONS, SKIPPED } from "@/lib/intake/flow";
import { replyTo } from "@/lib/intake/replies";
const a = (value: unknown, display = "x") => ({ value, display }) as never;
test("replies explain an answer and work out the usable share correctly", () => {
  expect(replyTo("carpet_area", { size: a({ value: 1850, unit: "sqft" }), carpet_area: a(1180) })).toContain("64%");
  expect(replyTo("status", { status: a("pre_launch") })).toContain("RERA");
  expect(replyTo("price", { price: a({ kind: "total", amount: 1 }) })).toBeNull();
});
test("a skipped or missing answer never breaks a reply", () => {
  for (const q of QUESTIONS) { expect(replyTo(q.key, {})).toBeNull(); if (q.optional) expect(() => replyTo(q.key, { [q.key]: a(SKIPPED, "Skipped") })).not.toThrow(); }
});
test("Indian mobile numbers are read however they are typed", () => {
  for (const x of ["9876543210", "+91 98765 43210", "098765-43210", "919876543210"]) expect(indianMobile(x)).toBe("9876543210");
  for (const x of ["12345", "5876543210", "98765432101", ""]) expect(indianMobile(x)).toBeNull();
});
