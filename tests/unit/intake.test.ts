import { describe, expect, it } from "vitest";
import { activeQuestions, extractHints, nextQuestion, parseAnswer, progress, QUESTIONS, SKIPPED, staleKeys, toPropertyInput, type Answers } from "@/lib/intake/flow";

const q = (k: string) => QUESTIONS.find((x) => x.key === k)!;
function run(raw: Record<string, unknown>): Answers {
  const a: Answers = {};
  for (let n = nextQuestion(a); n; n = nextQuestion(a)) { const p = parseAnswer(n, raw[n.key] ?? SKIPPED, a); if (!p.ok) throw new Error(`${n.key}: ${p.error}`); a[n.key] = { value: p.value, display: p.display }; }
  return a;
}
const plot = { project: "Green Acres", developer: "Individual seller", location: { state: "Punjab", city: "Mohali", locality: "Kharar" }, price: "40 lakh", inclusions: "base price only", type: "residential plot", size: "1 kanal", unit_factor: "5445", status: "resale", purpose: "personal", land_class: "residential", layout_approval: "haan", road_access: "yes", loan: "no" };

describe("conversation", () => {
  it("asks plot questions for a plot, not apartment ones", () => { const keys = activeQuestions(run(plot)).map((x) => x.key); expect(keys).toContain("survey"); expect(keys).not.toContain("bhk"); expect(keys).not.toContain("area_basis"); expect(keys).toContain("loan"); });
  it("uses the confirmed local unit", () => { const p = toPropertyInput(run(plot)); if ("missing" in p) throw new Error(); expect(p.area.sqft).toBe(5445); expect(p.area.basis).toBe("plot"); });
  it("skips the conversion when the local unit isn't confirmed", () => { const p = toPropertyInput(run({ ...plot, unit_factor: undefined })); if ("missing" in p) throw new Error(); expect(p.area.sqft).toBeNull(); expect(p.totalPrice).toBe(4_000_000); });
  it("clarifies an ambiguous price and turns a rate into a total", () => {
    const a = run({ ...plot, type: "flat", size: "1000 sq ft", area_basis: "carpet", price: "9000", price_basis: "rate per sq ft", bhk: "2", parking: "yes", oc: "yes" });
    const p = toPropertyInput(a); if ("missing" in p) throw new Error(); expect(p.totalPrice).toBe(9_000_000); expect(p.carpetSqft).toBe(1000);
  });
  it("drops answers that stop applying after an edit", () => { const a = run({ ...plot, type: "apartment", size: "900 sq ft", area_basis: "carpet", bhk: "2", parking: "no", oc: "no" }); a.type = { value: "residential_plot", display: "Residential plot" }; expect(staleKeys(a)).toEqual(expect.arrayContaining(["bhk", "area_basis", "oc", "parking"])); });
  it("understands plain language", () => { expect(q("type").parse("it's a 3bhk flat", {})).toMatchObject({ ok: true, value: "apartment" }); expect(q("purpose").parse("family ke liye rehna hai", {})).toMatchObject({ ok: true, value: "personal" }); });
  it("validates", () => {
    expect(q("location").parse({ state: "Punjab", city: "Mohali", locality: "Kharar", pin: "012345" }, {}).ok).toBe(false); expect(q("size").parse("1850", {}).ok).toBe(false); expect(q("project").parse(" ", {}).ok).toBe(false);
    expect(q("carpet_area").parse("2000", { size: { value: { value: 1850, unit: "sqft" }, display: "" } }).ok).toBe(false);
  });
  it("picks up details people volunteer", () => expect(extractHints("3BHK in Noida for 1.8 crore")).toMatchObject({ price: "1.8 crore", bhk: "3 BHK", type: "apartment", location: { state: "Uttar Pradesh", city: "Noida" } }));
  it("moves progress forward only", () => { const a: Answers = {}; let last = 0; const all = run(plot); for (const k of Object.keys(all)) { a[k] = all[k]; const p = progress(a).pct; expect(p).toBeGreaterThanOrEqual(last); last = p; } expect(last).toBe(100); });
});
