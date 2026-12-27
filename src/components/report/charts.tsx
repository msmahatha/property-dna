"use client";
import { CartesianGrid, Line, LineChart, ReferenceArea, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { formatINR, formatShort } from "@/lib/domain/money";
import type { ReportContent, ScenarioResult } from "@/lib/domain/report";

export const SCENARIO_COLOR: Record<string, string> = { downside: "#7FA8E6", conservative: "#4280D6", moderate: "#1259C3", optimistic: "#0A2F6B" };
const tick = { fontSize: 13, fill: "#475569", fontFamily: "Schibsted Grotesk" };
const box = "rounded-xl border border-line bg-white px-3 py-2 text-sm shadow-sheet";

/** Every comparable as a dot on one rate axis, with the middle half shaded and the buyer's offer marked. */
export function PriceChart({ price, offered }: { price: ReportContent["price"]; offered: number }) {
  const b = price.benchmark!;
  const rows = price.comparables.filter((c) => c.areaBasis === b.basis && c.kind === b.kind).map((c, i) => ({ x: c.ratePerSqft, y: 1 + ((i % 3) - 1) * 0.35, label: c.label, date: c.observedOn }));
  const xs = [...rows.map((r) => r.x), offered], pad = (Math.max(...xs) - Math.min(...xs)) * 0.12;
  const near = offered > (Math.max(...xs) + Math.min(...xs)) / 2 ? "insideTopRight" : "insideTopLeft";
  return (
    <figure>
      <div className="h-52" role="img" aria-label={`Your rate ${formatINR(offered)} per sq ft against ${rows.length} comparables with a median of ${formatINR(b.mid)}`}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 28, right: 12, bottom: 4, left: 12 }}>
            <XAxis type="number" dataKey="x" domain={[Math.floor((Math.min(...xs) - pad) / 100) * 100, Math.ceil((Math.max(...xs) + pad) / 100) * 100]} tickFormatter={(v) => formatINR(v)} tick={tick} tickLine={false} axisLine={{ stroke: "#CBD5E1" }} tickCount={5} />
            <YAxis type="number" dataKey="y" domain={[0, 2]} hide />
            <ReferenceArea x1={b.low} x2={b.high} fill="#1259C3" fillOpacity={0.1} />
            <ReferenceLine x={b.mid} stroke="#1259C3" strokeDasharray="4 4" />
            <ReferenceLine x={offered} stroke="#0A7A55" strokeWidth={2.5} label={{ value: "Your offer", position: near, fill: "#0A7A55", fontSize: 14, fontWeight: 700, offset: 8 }} />
            <Tooltip cursor={false} content={({ payload }) => (payload?.[0] ? <div className={box}><strong>{formatINR(payload[0].payload.x)} per sq ft</strong><br />{payload[0].payload.label}<br />{payload[0].payload.date}</div> : null)} />
            <Scatter data={rows} shape={(d: { cx?: number; cy?: number }) => <circle cx={d.cx} cy={d.cy} r={9} fill="#1259C3" stroke="#fff" strokeWidth={2} />} isAnimationActive={false} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="mt-1 text-sm text-muted">Each dot is one {b.kind === "asking" ? "asking price" : "registered sale"} per sq ft. The dashed line is the median and the shaded band is the middle half.</figcaption>
    </figure>
  );
}

export function ScenarioChart({ scenarios }: { scenarios: ScenarioResult[] }) {
  const data = Array.from({ length: 11 }, (_, y) => ({ year: y, ...Object.fromEntries(scenarios.map((s) => [s.key, s.series[y]])) }));
  return (
    <figure>
      <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">{scenarios.map((s) => <li key={s.key} className="inline-flex items-center gap-1.5"><span className="h-[3px] w-5 rounded" style={{ background: SCENARIO_COLOR[s.key] }} />{s.label}, {s.growthPct}% a year</li>)}</ul>
      <div className="h-72" role="img" aria-label={`Projected value over ten years: ${scenarios.map((s) => `${s.label} ${formatShort(s.year10)}`).join(", ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 14, bottom: 4, left: 4 }}>
            <CartesianGrid vertical={false} stroke="#D9E4EF" />
            <XAxis dataKey="year" tick={tick} tickLine={false} axisLine={{ stroke: "#CBD5E1" }} tickFormatter={(y) => (y === 0 ? "Now" : `Yr ${y}`)} interval={1} />
            <YAxis width={76} tick={tick} tickLine={false} axisLine={false} tickFormatter={(v) => formatShort(v)} domain={["auto", "auto"]} />
            <Tooltip content={({ payload, label }) => payload?.length ? <div className={box}><strong>{label === 0 ? "Now" : `Year ${label}`}</strong>{[...payload].reverse().map((p) => <div key={String(p.dataKey)} className="flex justify-between gap-5"><span>{scenarios.find((s) => s.key === p.dataKey)?.label}</span><span className="font-semibold">{formatShort(Number(p.value))}</span></div>)}</div> : null} />
            {scenarios.map((s) => <Line key={s.key} dataKey={s.key} stroke={SCENARIO_COLOR[s.key]} strokeWidth={2.25} dot={false} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />)}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
