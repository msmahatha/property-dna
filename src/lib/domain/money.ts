/** Indian currency parsing and formatting. */

export type ParsedPrice =
  | { ok: true; kind: "total"; amount: number }
  | { ok: true; kind: "rate"; ratePerSqft: number }
  | { ok: true; kind: "ambiguous"; amount: number }
  | { ok: false; error: string };

const UNIT: Record<string, number> = {
  crore: 1e7, crores: 1e7, cr: 1e7, crs: 1e7, करोड़: 1e7, करोड: 1e7,
  lakh: 1e5, lakhs: 1e5, lac: 1e5, lacs: 1e5, l: 1e5, लाख: 1e5,
  thousand: 1e3, k: 1e3, हज़ार: 1e3, हजार: 1e3,
};
const UNIT_RE = "crores?|crs?|lakhs?|lacs?|l|thousand|k|करोड़|करोड|लाख|हज़ार|हजार";
const RATE_RE = /(?:per|\/|a|प्रति)\s*(sq\.?\s*(?:ft|feet|foot)\.?|sqft|square\s*(?:feet|foot)|sft|sq\.?\s*m(?:t|tr|etre|eter)?s?\.?|sqm|square\s*met(?:re|er)s?|sq\.?\s*(?:yd|yard)s?\.?|gaj|square\s*yards?)/i;

/** Reads "1 crore 20 lakh", "₹95,00,000", "85 lakh", "9k". Returns null when there is no usable number. */
export function parseAmount(raw: string): number | null {
  const s = raw.toLowerCase().replace(/₹|rs\.?|inr|\/-/g, " ").replace(/,/g, "").trim();
  if (/-\s*\d/.test(s)) return null;
  const withUnit = [...s.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${UNIT_RE})(?![a-z])`, "g"))];
  if (withUnit.length) {
    const total = withUnit.reduce((sum, m) => sum + Number(m[1]) * UNIT[m[2]], 0);
    return total > 0 ? Math.round(total) : null;
  }
  const plain = s.match(/\d+(?:\.\d+)?/);
  if (!plain) return null;
  const n = Number(plain[0]);
  return n > 0 && Number.isFinite(n) ? Math.round(n) : null;
}

export function parsePrice(raw: string): ParsedPrice {
  const text = raw.trim();
  if (!text) return { ok: false, error: "Enter a price, for example 85 lakh or ₹1.2 crore." };
  const rate = text.match(RATE_RE);
  const amount = parseAmount(rate ? text.slice(0, rate.index) : text);
  if (amount === null) return { ok: false, error: "I couldn't read a price there. Try 85 lakh, 1.2 crore, ₹95,00,000 or 9000 per sq ft." };
  if (rate) {
    const unit = rate[1].toLowerCase().replace(/[\s.]/g, "");
    const perSqft = /^(sqm|squaremet)/.test(unit) ? amount / 10.7639104 : /^(sqy|gaj|squareyard)/.test(unit) ? amount / 9 : amount;
    if (perSqft < 10 || perSqft > 1_000_000) return { ok: false, error: "That rate looks out of range. Check it and enter it again." };
    return { ok: true, kind: "rate", ratePerSqft: Math.round(perSqft * 100) / 100 };
  }
  if (amount > 50_000_000_000) return { ok: false, error: "That price looks out of range. Check it and enter it again." };
  // A bare number below ₹2 lakh is far more likely to be a rate than a full price. Ask, never guess.
  if (amount < 200_000) return { ok: true, kind: "ambiguous", amount };
  return { ok: true, kind: "total", amount };
}

const full = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** ₹85,00,000 */
export function formatINR(n: number): string {
  const r = Math.round(n);
  return `${r < 0 ? "-" : ""}₹${full.format(Math.abs(r))}`;
}

const trim = (n: number) => n.toFixed(2).replace(/\.?0+$/, "");

/** ₹85 Lakh, ₹1.25 Cr. Below one lakh it falls back to the full figure. */
export function formatShort(n: number): string {
  const a = Math.abs(n), sign = n < 0 ? "-" : "";
  if (a >= 9_999_500) return `${sign}₹${(a / 1e7).toFixed(2).replace(/\.00$/, "")} Cr`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5)} Lakh`;
  return formatINR(n);
}

export const formatRate = (n: number) => `${formatINR(n)} per sq ft`;
export const formatPct = (n: number, digits = 1) => `${n > 0 ? "+" : ""}${n.toFixed(digits)}%`;
