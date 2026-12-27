import { findDutyRule, GST_RULE, gstRate } from "./cost-rules";
import type { Assumptions, BuyerCategory, PropertyInput } from "./types";

export interface CostLine {
  key: string; label: string; amount: number | null; basis: string;
  sourceUrl?: string; group: "price" | "government" | "builder";
}
export interface CostBreakdown { lines: CostLine[]; total: number; complete: boolean; notes: string[]; ruleFrom: string | null }

export function computeCosts(p: PropertyInput, a: Assumptions, buyer: BuyerCategory, on: string): CostBreakdown | null {
  if (!p.totalPrice) return null;
  const price = p.totalPrice, notes: string[] = [], lines: CostLine[] = [];
  lines.push({ key: "price", label: "Quoted purchase price", amount: price, basis: `You were quoted ${p.quotedAs}`, group: "price" });

  const inclusive = p.inclusions === "with_gst_charges" || p.inclusions === "all_in";
  const g = gstRate({ type: p.type, status: p.status, price, carpetSqft: p.carpetSqft, city: p.location.city });
  if (inclusive) {
    lines.push({ key: "gst", label: "GST", amount: 0, basis: "Included in the quote, by your account", group: "government" });
  } else {
    lines.push({ key: "gst", label: "GST", amount: Math.round((price * g.rate) / 100), basis: g.basis, sourceUrl: GST_RULE.sourceUrl, group: "government" });
  }

  const rule = findDutyRule(p.location.state, on);
  if (p.inclusions === "all_in") {
    lines.push({ key: "stamp_duty", label: "Stamp duty and registration", amount: 0, basis: "Included in the quote, by your account. Get this in writing.", group: "government" });
  } else if (rule) {
    for (const l of rule.calc({ value: price, city: p.location.city, buyer, rural: !!a.isRural }))
      lines.push({ ...l, sourceUrl: rule.sourceUrl, group: "government" });
    notes.push(rule.note);
    notes.push("Stamp duty is charged on the higher of your price and the government guidance value. We used your price, so the real figure can be higher.");
  } else {
    lines.push({ key: "stamp_duty", label: "Stamp duty", amount: null, basis: `We do not hold a checked rate for ${p.location.state}. Enter it below.`, group: "government" });
    lines.push({ key: "registration", label: "Registration fee", amount: null, basis: `We do not hold a checked rate for ${p.location.state}. Enter it below.`, group: "government" });
  }

  const builder: [string, string, number | undefined][] = [
    ["parking", "Parking", a.parkingCharge], ["clubhouse", "Clubhouse", a.clubhouseCharge], ["maintenance_deposit", "Maintenance deposit", a.maintenanceDeposit],
  ];
  for (const [key, label, amount] of builder) {
    if (amount === undefined) continue;
    lines.push({ key, label, amount: inclusive ? 0 : amount, basis: inclusive ? "Included in the quote, by your account" : "From the documents reviewed", group: "builder" });
  }
  (a.otherCharges ?? []).forEach((c, i) =>
    lines.push({ key: `other_${i}`, label: c.label, amount: inclusive ? 0 : c.amount, basis: inclusive ? "Included in the quote, by your account" : "From the documents reviewed", group: "builder" }));
  if (!builder.some(([, , v]) => v !== undefined) && !(a.otherCharges ?? []).length && !["resale", "vacant_land"].includes(p.status) && !inclusive)
    notes.push("No cost sheet was available, so parking, clubhouse and deposit charges are not in this total. Ask for a full cost sheet.");
  if (p.inclusions === "unknown") notes.push("You were not sure what the quote includes, so we treated it as the base price.");

  return {
    lines, notes, ruleFrom: rule?.from ?? null,
    total: lines.reduce((s, l) => s + (l.amount ?? 0), 0),
    complete: lines.every((l) => l.amount !== null),
  };
}
