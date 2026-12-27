/** Deterministic calculations. Each returns null for inputs it cannot honestly answer. */

const ok = (...n: number[]) => n.every((x) => Number.isFinite(x));

export function pricePerSqft(price: number, areaSqft: number): number | null {
  return ok(price, areaSqft) && price > 0 && areaSqft > 0 ? price / areaSqft : null;
}
export function premiumPct(offered: number, benchmark: number): number | null {
  return ok(offered, benchmark) && benchmark > 0 && offered > 0 ? ((offered - benchmark) / benchmark) * 100 : null;
}
export function grossYield(annualRent: number, price: number): number | null {
  return ok(annualRent, price) && price > 0 && annualRent >= 0 ? (annualRent / price) * 100 : null;
}
export function netYield(annualRent: number, annualExpenses: number, acquisitionCost: number): number | null {
  return ok(annualRent, annualExpenses, acquisitionCost) && acquisitionCost > 0 && annualRent >= 0 && annualExpenses >= 0
    ? ((annualRent - annualExpenses) / acquisitionCost) * 100 : null;
}
export function futureValue(current: number, annualPct: number, years: number): number | null {
  return ok(current, annualPct, years) && current > 0 && years >= 0 && annualPct > -100 ? current * Math.pow(1 + annualPct / 100, years) : null;
}
export function emi(principal: number, annualRatePct: number, months: number): number | null {
  if (!ok(principal, annualRatePct, months) || principal < 0 || annualRatePct < 0 || months <= 0) return null;
  const r = annualRatePct / 1200;
  if (r === 0) return principal / months;
  const f = Math.pow(1 + r, months);
  return (principal * r * f) / (f - 1);
}

export function quantile(values: number[], q: number): number {
  const s = [...values].sort((a, b) => a - b);
  const pos = (s.length - 1) * q, lo = Math.floor(pos), hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}
