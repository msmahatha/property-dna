"use client";
import { useMemo, useState } from "react";
import { computeCosts } from "@/lib/domain/costs";
import { emi, futureValue, netYield } from "@/lib/domain/finance";
import { formatINR, formatShort } from "@/lib/domain/money";
import type { ReportContent, ScenarioResult } from "@/lib/domain/report";
import type { BuyerCategory } from "@/lib/domain/types";
import { ScenarioChart } from "./charts";

const num = (s: string) => { const n = Number(s.replace(/,/g, "")); return s.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null; };

function Num({ label, value, set, suffix, note }: { label: string; value: string; set: (s: string) => void; suffix?: string; note?: string }) {
  const bad = value.trim() !== "" && num(value) === null;
  return (
    <label className="block text-sm font-semibold">{label}
      <span className="relative mt-1 block"><input className="field pr-11" inputMode="decimal" value={value} onChange={(e) => set(e.target.value)} aria-invalid={bad} />{suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-normal text-muted">{suffix}</span>}</span>
      {bad ? <span className="mt-1 block font-normal text-critical">Enter a number.</span> : note && <span className="mt-1 block font-normal text-muted">{note}</span>}
    </label>
  );
}

export function CostCalculator({ report, assumedCharges }: { report: ReportContent; assumedCharges: { key: string; label: string; amount: number }[] }) {
  const p = report.property;
  const [price, setPrice] = useState(String(p.totalPrice ?? "")), [buyer, setBuyer] = useState<BuyerCategory>("standard");
  const [extra, setExtra] = useState<Record<string, string>>(Object.fromEntries(assumedCharges.map((c) => [c.key, String(c.amount)])));
  const [stamp, setStamp] = useState(""), [other, setOther] = useState("");
  const n = num(price);
  const calc = useMemo(() => (n ? computeCosts({ ...p, totalPrice: n, quotedAs: formatShort(n) }, {}, buyer, report.meta.generatedAt.slice(0, 10)) : null), [n, buyer, p, report.meta.generatedAt]);
  const gov = calc?.lines.filter((l) => l.group === "government") ?? [];
  const manual = gov.some((l) => l.amount === null);
  const total = calc ? calc.total + (manual ? Math.round((n! * (num(stamp) ?? 0)) / 100) : 0) + Object.values(extra).reduce((s, x) => s + (num(x) ?? 0), 0) + (num(other) ?? 0) : 0;
  return (
    <div className="rise panel p-5 sm:p-6">
      <h3 className="text-xl">Cost calculator</h3>
      <p className="mt-1 text-muted">Change any figure to see what it does to your total.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Num label="Purchase price" value={price} set={setPrice} suffix="₹" note={n ? formatShort(n) : undefined} />
        <label className="block text-sm font-semibold">Who is buying?<select className="field mt-1" value={buyer} onChange={(e) => setBuyer(e.target.value as BuyerCategory)}><option value="standard">Man or company</option><option value="woman">Woman, sole owner</option><option value="joint">Joint owners</option></select></label>
        {manual && <Num label="Stamp duty and registration" value={stamp} set={setStamp} suffix="%" note="Ask the sub-registrar for the combined rate." />}
        {assumedCharges.map((c) => <Num key={c.key} label={c.label} value={extra[c.key]} set={(s) => setExtra({ ...extra, [c.key]: s })} suffix="₹" />)}
        <Num label="Anything else" value={other} set={setOther} suffix="₹" note="Interiors, brokerage, legal fees" />
      </div>
      <dl className="mt-5 grid gap-x-8 gap-y-1 border-t border-line pt-4 sm:grid-cols-2">
        {gov.map((l) => <div key={l.key} className="flex justify-between gap-4"><dt className="text-muted">{l.label}</dt><dd className="font-semibold">{l.amount === null ? "Enter a rate" : formatINR(l.amount)}</dd></div>)}
      </dl>
      <p className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-4" aria-live="polite"><span className="font-semibold">Your estimated total</span><span className="text-2xl font-semibold text-navy" data-testid="calc-total"><span key={total} className="settle">{calc ? formatINR(total) : "Enter a price"}</span></span></p>
    </div>
  );
}

export function ScenarioExplorer({ report }: { report: ReportContent }) {
  const inv = report.investment, price = report.property.totalPrice!;
  const [rates, setRates] = useState<Record<string, string>>(Object.fromEntries(inv.scenarios.map((s) => [s.key, String(s.growthPct)])));
  const scenarios: ScenarioResult[] = inv.scenarios.map((s) => {
    const r = Number(rates[s.key]), g = rates[s.key].trim() !== "" && Number.isFinite(r) && r > -50 && r <= 50 ? r : s.growthPct;
    const series = Array.from({ length: 11 }, (_, y) => Math.round(futureValue(price, g, y)!));
    return { ...s, growthPct: g, series, year5: series[5], year10: series[10] };
  });
  return (
    <div className="rise panel p-5 sm:p-6">
      <h3 className="text-xl">What the price could look like</h3>
      <p className="mt-1 max-w-[65ch] text-muted">These are projections from fixed yearly growth rates, not forecasts. Change the rates to test your own view.</p>
      <div className="mt-5"><ScenarioChart scenarios={scenarios} /></div>
      <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[420px] text-left">
        <thead><tr className="border-b border-line text-sm text-muted"><th className="py-2 pr-3 font-semibold">Scenario</th><th className="py-2 pr-3 font-semibold">Growth a year</th><th className="py-2 pr-3 text-right font-semibold">After 5 years</th><th className="py-2 text-right font-semibold">After 10 years</th></tr></thead>
        <tbody>{scenarios.map((s) => <tr key={s.key} className="border-b border-line last:border-0"><th scope="row" className="py-2 pr-3 font-semibold">{s.label}</th><td className="py-2 pr-3"><span className="inline-flex items-center gap-1"><input aria-label={`${s.label} growth, percent a year`} className="field w-20 py-1.5 text-right" inputMode="decimal" value={rates[s.key]} onChange={(e) => setRates({ ...rates, [s.key]: e.target.value })} />%</span></td><td className="py-2 pr-3 text-right">{formatShort(s.year5)}</td><td className="py-2 text-right">{formatShort(s.year10)}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}

export function LoanAndRent({ report }: { report: ReportContent }) {
  const price = report.property.totalPrice!, inv = report.investment;
  const [loan, setLoan] = useState(String(Math.round(price * 0.75))), [rate, setRate] = useState("8.5"), [years, setYears] = useState("20");
  const [rent, setRent] = useState(String(inv.monthlyRent ?? "")), [vacancy, setVacancy] = useState(String(inv.vacancyPct)), [costs, setCosts] = useState(String(inv.annualExpenses));
  const l = num(loan), r = num(rate), y = num(years), m = num(rent), vac = num(vacancy), ex = num(costs);
  const e = l !== null && r !== null && y ? emi(l, r, Math.round(y * 12)) : null;
  const net = m !== null && vac !== null && vac <= 100 && ex !== null ? netYield(m * 12 * (1 - vac / 100), ex, report.costs?.total ?? price) : null;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="rise panel p-5 sm:p-6"><h3 className="text-xl">Monthly loan payment</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2"><Num label="Loan" value={loan} set={setLoan} suffix="₹" /><Num label="Interest" value={rate} set={setRate} suffix="%" /><Num label="Term" value={years} set={setYears} suffix="yrs" /></div>
        <p className="mt-4" aria-live="polite"><span className="text-2xl font-semibold text-navy"><span key={e} className="settle">{e ? formatINR(e) : "Check the figures"}</span></span>{e && <span className="text-muted"> a month</span>}</p>
        <p className="mt-1 text-sm text-muted">The interest rate is an example. Use your bank&apos;s offer.</p>
      </div>
      <div className="rise panel p-5 sm:p-6"><h3 className="text-xl">Net rental yield</h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-2"><Num label="Monthly rent" value={rent} set={setRent} suffix="₹" /><Num label="Vacancy" value={vacancy} set={setVacancy} suffix="%" /><Num label="Yearly costs" value={costs} set={setCosts} suffix="₹" /></div>
        <p className="mt-4" aria-live="polite"><span className="text-2xl font-semibold text-navy"><span key={net} className="settle">{net !== null ? `${net.toFixed(1)}%` : "Enter the rent"}</span></span>{net !== null && <span className="text-muted"> a year on your total cost</span>}</p>
        <p className="mt-1 text-sm text-muted">Before income tax and loan interest.</p>
      </div>
    </div>
  );
}
