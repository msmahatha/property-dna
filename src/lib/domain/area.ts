/** Area units. Regional units vary by state and even by district, so they are never converted without a confirmed local definition. */

export const STANDARD_UNITS = {
  sqft: { label: "Square feet", short: "sq ft", toSqft: 1 },
  sqm: { label: "Square metres", short: "sq m", toSqft: 10.7639104 },
  sqyd: { label: "Square yards", short: "sq yd", toSqft: 9 },
  acre: { label: "Acres", short: "acres", toSqft: 43560 },
  hectare: { label: "Hectares", short: "hectares", toSqft: 107639.104 },
} as const;

export const REGIONAL_UNITS = {
  bigha: { label: "Bigha" }, biswa: { label: "Biswa" }, katha: { label: "Katha" }, guntha: { label: "Guntha" }, cent: { label: "Cent" },
  ground: { label: "Ground" }, kanal: { label: "Kanal" }, marla: { label: "Marla" },
} as const;

export type StandardUnit = keyof typeof STANDARD_UNITS;
export type RegionalUnit = keyof typeof REGIONAL_UNITS;
export type AreaUnit = StandardUnit | RegionalUnit;

export const isRegional = (u: string): u is RegionalUnit => u in REGIONAL_UNITS;
export const isUnit = (u: string): u is AreaUnit => u in STANDARD_UNITS || isRegional(u);
export const unitLabel = (u: AreaUnit) => (isRegional(u) ? REGIONAL_UNITS[u].label : STANDARD_UNITS[u].label);

/** Returns null for a regional unit without a confirmed factor. */
export function toSqft(value: number, unit: AreaUnit, confirmedFactor?: number | null): number | null {
  if (!Number.isFinite(value) || value <= 0) return null;
  if (isRegional(unit)) return confirmedFactor && confirmedFactor > 0 ? value * confirmedFactor : null;
  return value * STANDARD_UNITS[unit].toSqft;
}

const UNIT_WORDS: [RegExp, AreaUnit][] = [
  [/sq\.?\s*(?:ft|feet|foot)|sqft|sft|square\s*f(?:ee|oo)t/i, "sqft"],
  [/sq\.?\s*(?:yd|yard)s?|square\s*yards?|gaj/i, "sqyd"],
  [/sq\.?\s*m(?:t|tr|etre|eter)?s?\b|sqm|square\s*met/i, "sqm"],
  [/acres?/i, "acre"], [/hectares?|\bha\b/i, "hectare"],
  [/bighas?/i, "bigha"], [/biswas?/i, "biswa"], [/kathas?|cottahs?/i, "katha"], [/gunthas?|guntas?/i, "guntha"], [/cents?/i, "cent"],
  [/grounds?/i, "ground"], [/kanals?/i, "kanal"], [/marlas?/i, "marla"],
];

/** Reads "1,850 sq ft" or "2 bigha". Without a unit word it returns unit: null so the caller can ask. */
export function parseArea(raw: string): { value: number; unit: AreaUnit | null } | null {
  const m = raw.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  if (!m || /-\s*\d/.test(raw)) return null;
  const value = Number(m[0]);
  if (!(value > 0)) return null;
  return { value, unit: UNIT_WORDS.find(([re]) => re.test(raw))?.[1] ?? null };
}
