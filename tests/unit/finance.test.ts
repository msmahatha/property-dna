import { describe, expect, it } from "vitest";
import { emi, futureValue, grossYield, netYield, premiumPct, pricePerSqft, quantile } from "@/lib/domain/finance";
import { formatINR, formatShort, parseAmount, parsePrice } from "@/lib/domain/money";
import { parseArea, toSqft } from "@/lib/domain/area";
import { computeCosts } from "@/lib/domain/costs";
import { findDutyRule, gstRate } from "@/lib/domain/cost-rules";
import type { PropertyInput } from "@/lib/domain/types";

describe("calculations", () => {
  it("matches worked examples", () => {
    expect(pricePerSqft(9_000_000, 1000)).toBe(9000);
    expect(premiumPct(110, 100)).toBeCloseTo(10);
    expect(grossYield(360_000, 9_000_000)).toBeCloseTo(4);
    expect(netYield(360_000, 60_000, 10_000_000)).toBeCloseTo(3);
    expect(futureValue(100, 10, 2)).toBeCloseTo(121);
    expect(emi(5_000_000, 8.5, 240)).toBeCloseTo(43391.16, 0);
  });
  it("handles zero interest and rejects bad input", () => {
    expect(emi(1_200_000, 0, 120)).toBe(10_000);
    expect(emi(100, 8, 0)).toBeNull(); expect(emi(-1, 8, 12)).toBeNull(); expect(emi(NaN, 8, 12)).toBeNull();
    expect(pricePerSqft(100, 0)).toBeNull(); expect(premiumPct(100, 0)).toBeNull(); expect(grossYield(1, 0)).toBeNull();
    expect(netYield(1, 1, 0)).toBeNull(); expect(futureValue(100, -100, 1)).toBeNull();
  });
  it("interpolates quantiles", () => { expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5); expect(quantile([5], 0.25)).toBe(5); });
});

describe("Indian prices", () => {
  it.each([["85 lakh", 8_500_000], ["1.2 crore", 12_000_000], ["₹95,00,000", 9_500_000], ["1.5 Cr", 15_000_000], ["7500000", 7_500_000], ["1 crore 20 lakh", 12_000_000], ["Rs. 72 lacs", 7_200_000], ["85L", 8_500_000], ["85 लाख", 8_500_000], ["1.8cr all in", 18_000_000]])("reads %s", (s, n) => {
    expect(parsePrice(s)).toEqual({ ok: true, kind: "total", amount: n });
  });
  it("reads unit rates and normalises them to sq ft", () => {
    expect(parsePrice("9000 per sq ft")).toEqual({ ok: true, kind: "rate", ratePerSqft: 9000 });
    expect(parsePrice("9k/sqft")).toEqual({ ok: true, kind: "rate", ratePerSqft: 9000 });
    expect(parsePrice("27000 per sq yard")).toEqual({ ok: true, kind: "rate", ratePerSqft: 3000 });
  });
  it("asks about a small bare number instead of guessing", () => expect(parsePrice("9000")).toEqual({ ok: true, kind: "ambiguous", amount: 9000 }));
  it.each(["", "abc", "-5 lakh", "0"])("rejects %j", (s) => expect(parsePrice(s).ok).toBe(false));
  it("formats", () => {
    expect(formatINR(8_500_000)).toBe("₹85,00,000"); expect(formatShort(8_500_000)).toBe("₹85 Lakh"); expect(formatShort(12_500_000)).toBe("₹1.25 Cr");
    expect(formatShort(18_000_000)).toBe("₹1.80 Cr"); expect(formatShort(20_000_000)).toBe("₹2 Cr"); expect(formatShort(9_999_999)).toBe("₹1 Cr"); expect(formatINR(-500)).toBe("-₹500");
    expect(parseAmount("1.25 lakh")).toBe(125_000);
  });
});

describe("areas", () => {
  it("converts standard units", () => { expect(toSqft(100, "sqyd")).toBe(900); expect(toSqft(1, "acre")).toBe(43560); expect(toSqft(100, "sqm")).toBeCloseTo(1076.39, 2); expect(toSqft(1, "hectare")).toBeCloseTo(107639.1, 1); });
  it("never converts a regional unit without a confirmed size", () => { expect(toSqft(2, "bigha")).toBeNull(); expect(toSqft(2, "bigha", 27000)).toBe(54000); });
  it("reads units, and says when one is missing", () => { expect(parseArea("1,850 sq. ft.")).toEqual({ value: 1850, unit: "sqft" }); expect(parseArea("200 gaj")).toEqual({ value: 200, unit: "sqyd" }); expect(parseArea("1850")).toEqual({ value: 1850, unit: null }); expect(parseArea("-5 acres")).toBeNull(); expect(toSqft(0, "sqft")).toBeNull(); });
});

const base: PropertyInput = { projectName: "X", developerName: null, developerKind: "unknown", location: { state: "Uttar Pradesh", city: "Noida", locality: "L" }, totalPrice: 10_000_000, quotedAs: "₹1 Cr", inclusions: "base_only", type: "apartment", area: { display: "", sqft: 1200, basis: "carpet" }, carpetSqft: 1200, status: "under_construction", objective: "personal", details: [] };
const amount = (p: Partial<PropertyInput>, key: string, buyer: "standard" | "woman" = "standard", rural = false) => computeCosts({ ...base, ...p }, { isRural: rural }, buyer, "2026-12-27")!.lines.find((l) => l.key === key)?.amount;
const at = (state: string, city: string, totalPrice: number) => ({ location: { state, city, locality: "L" }, totalPrice });

describe("acquisition cost", () => {
  it("applies state rules", () => {
    expect(amount({}, "stamp_duty")).toBe(700_000); expect(amount({}, "stamp_duty", "woman")).toBe(600_000); expect(amount({ totalPrice: 12_000_000 }, "stamp_duty", "woman")).toBe(840_000);
    expect(amount(at("Karnataka", "Bengaluru", 8_000_000), "stamp_duty")).toBe(448_000); expect(amount(at("Karnataka", "Bengaluru", 8_000_000), "registration")).toBe(160_000); expect(amount(at("Karnataka", "Hubli", 8_000_000), "stamp_duty", "standard", true)).toBe(452_000);
    expect(amount(at("Telangana", "Hyderabad", 10_000_000), "stamp_duty")).toBe(700_000);
    expect(amount(at("Maharashtra", "Mumbai", 6_000_000), "stamp_duty")).toBe(360_000); expect(amount(at("Maharashtra", "Mumbai", 6_000_000), "registration")).toBe(30_000);
  });
  it("leaves unknown states blank rather than guessing", () => {
    const c = computeCosts({ ...base, ...at("Kerala", "Kochi", 5_000_000) }, {}, "standard", "2026-12-27")!;
    expect(c.complete).toBe(false); expect(c.lines.find((l) => l.key === "stamp_duty")!.amount).toBeNull();
  });
  it("respects effective dates", () => { expect(findDutyRule("Karnataka", "2025-08-30")).toBeNull(); expect(findDutyRule("Karnataka", "2025-08-31")).not.toBeNull(); });
  it("applies GST by stage and type", () => {
    const g = (o: object) => gstRate({ type: "apartment", status: "under_construction", price: 1e7, carpetSqft: 900, city: "Noida", ...o }).rate;
    expect(g({})).toBe(5); expect(g({ status: "ready" })).toBe(0); expect(g({ price: 4e6, carpetSqft: 600 })).toBe(1); expect(g({ price: 4e6, carpetSqft: 700 })).toBe(5); expect(g({ price: 4e6, carpetSqft: 900, city: "Indore" })).toBe(1); expect(g({ type: "commercial_office" })).toBe(12); expect(g({ type: "residential_plot" })).toBe(0);
  });
  it("does not add charges the quote already includes", () => { expect(amount({ inclusions: "with_gst_charges" }, "gst")).toBe(0); expect(amount({ inclusions: "all_in" }, "stamp_duty")).toBe(0); });
});
