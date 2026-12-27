import { Document, Font, Page, Path, renderToBuffer, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import path from "node:path";
import { formatINR, formatRate, formatShort } from "../domain/money";
import type { CheckState, ReportContent } from "../domain/report";
import { OUTCOMES } from "../domain/scoring";
import { OBJECTIVES, PROPERTY_STATUSES, PROPERTY_TYPES, SEVERITIES, VERIFICATION, type Category } from "../domain/types";
import { formatDate } from "../utils";

const dir = path.join(process.cwd(), "assets", "fonts");
Font.register({ family: "Inter", fonts: [{ src: path.join(dir, "Inter-Regular.otf"), fontWeight: 400 }, { src: path.join(dir, "Inter-SemiBold.otf"), fontWeight: 600 }, { src: path.join(dir, "Inter-Bold.otf"), fontWeight: 700 }] });
Font.register({ family: "Newsreader", src: path.join(dir, "Newsreader-Display.ttf") });
const SERIF = ["Newsreader", "Inter"];
Font.registerHyphenationCallback((w) => [w]);

const C = { navy: "#0A2650", blue: "#0A7A55", ink: "#0F172A", muted: "#475569", line: "#D9E4EF", good: "#0A7A55", attention: "#B45309", critical: "#C62828", unknown: "#93A7BF" };
const s = StyleSheet.create({
  page: { fontFamily: "Inter", fontSize: 10, color: C.ink, lineHeight: 1.5, paddingTop: 58, paddingBottom: 56, paddingHorizontal: 46 },
  head: { position: "absolute", top: 24, left: 46, right: 46, flexDirection: "row", justifyContent: "space-between", fontSize: 8.5, color: C.muted },
  foot: { position: "absolute", top: 802, left: 46, right: 46, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: C.muted },
  h1: { fontSize: 27, fontWeight: 700, color: C.navy, lineHeight: 1.15 }, h2: { fontFamily: SERIF, fontSize: 20, fontWeight: 400, color: C.navy, marginTop: 20, marginBottom: 8, lineHeight: 1.2 }, h3: { fontSize: 11, fontWeight: 700, color: C.navy, marginTop: 10, marginBottom: 3 },
  muted: { color: C.muted }, row: { flexDirection: "row", justifyContent: "space-between", borderBottomWidth: 0.7, borderBottomColor: C.line, paddingVertical: 5 }, bold: { fontWeight: 600 },
  item: { borderBottomWidth: 0.7, borderBottomColor: C.line, paddingVertical: 7 }, small: { fontSize: 8.5, color: C.muted },
});
const STATE: Record<CheckState, string> = { verified: "Verified", partial: "Partly verified", conflicting: "Conflicting records", user_provided: "Your answer only", unavailable: "Unavailable", professional: "Needs a lawyer", not_applicable: "Not applicable" };

const Rows = ({ rows }: { rows: [string, string][] }) => <View>{rows.map(([k, v]) => <View key={k} style={s.row} wrap={false}><Text style={[s.muted, { maxWidth: "60%" }]}>{k}</Text><Text style={[s.bold, { textAlign: "right", maxWidth: "58%" }]}>{v}</Text></View>)}</View>;
const Bullets = ({ items }: { items: string[] }) => <View>{items.map((x) => <View key={x} style={{ flexDirection: "row", marginBottom: 3 }} wrap={false}><Text style={{ width: 12, color: C.muted }}>•</Text><Text style={{ flex: 1 }}>{x}</Text></View>)}</View>;
const H2 = ({ children }: { children: string }) => <Text style={s.h2} minPresenceAhead={70}>{children}</Text>;
const H3 = ({ children }: { children: string }) => <Text style={s.h3} minPresenceAhead={36}>{children}</Text>;

function Findings({ r, cats }: { r: ReportContent; cats: Category[] }) {
  const list = r.findings.filter((f) => cats.includes(f.category) && f.status !== "not_applicable");
  if (!list.length) return <Text style={s.muted}>We found no records here. That is a gap in the evidence, not a clean result.</Text>;
  return <View>{list.map((f) => (
    <View key={f.id} style={s.item} wrap={false}>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={[s.bold, { flex: 1, paddingRight: 10 }]}>{f.title}</Text><Text style={{ fontSize: 8.5, fontWeight: 600, color: f.polarity === "positive" ? C.good : f.polarity === "neutral" ? C.muted : f.severity === "critical" || f.severity === "high" ? C.critical : C.attention }}>{f.polarity === "concern" ? SEVERITIES[f.severity] : f.polarity === "positive" ? "Positive" : "Noted"}</Text></View>
      <Text style={s.muted}>{f.description}</Text>
      {f.claimType === "allegation" ? <Text style={{ fontSize: 8.5, color: C.attention, fontWeight: 600 }}>This is an allegation. No authority has confirmed it.</Text> : null}
      <Text style={s.small}>{VERIFICATION[f.status]}. {f.sourceName}, checked {formatDate(f.retrievedAt)}</Text>
    </View>))}</View>;
}

const LIT = { good: "#5FD6A8", attention: "#FFB84D", critical: "#FF7A6B", unknown: "#34568A" };
/** The same strand as on screen, at rest. One bar for each check. */
function Strand({ checks }: { checks: string[] }) {
  const W = 455, H = 74, R = 31, k = (Math.PI * 2) / 130, y = (x: number, o: number) => H / 2 + Math.sin(x * k + 0.6 + o) * R;
  const line = (o: number, front: boolean) => { let d = "", on = false; for (let x = 0; x <= W; x += 2.5) { if (Math.cos(x * k + 0.6 + o) >= 0 === front) { d += `${on ? "L" : "M"}${x.toFixed(1)} ${y(x, o).toFixed(1)}`; on = true; } else on = false; } return d; };
  return (
    <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ marginTop: 16 }}>
      <Path d={line(0, false)} stroke="#234A85" strokeWidth={2.2} fill="none" /><Path d={line(2.35, false)} stroke="#17584F" strokeWidth={2.2} fill="none" />
      {checks.map((c, i) => { const x = ((i + 0.5) / checks.length) * W; return <Path key={i} d={`M${x} ${y(x, 0).toFixed(1)}L${x} ${y(x, 2.35).toFixed(1)}`} stroke={c} strokeWidth={c === LIT.unknown ? 1.2 : 2} />; })}
      <Path d={line(0, true)} stroke="#7DB2FA" strokeWidth={3} fill="none" /><Path d={line(2.35, true)} stroke="#5FD6A8" strokeWidth={3} fill="none" />
    </Svg>);
}

function ReportDocument({ r, reference, version }: { r: ReportContent; reference: string; version: number }) {
  const p = r.property, sc = r.score, b = r.price.benchmark, n = r.negotiation;
  const outcomeColor = sc.outcome === "favourable" ? C.good : sc.outcome === "high_risk" ? C.critical : sc.outcome === "insufficient" ? C.muted : C.attention;
  return (
    <Document title={`PropertyDNA report: ${p.projectName}`} author="PropertyDNA" language="en-IN">
      <Page size="A4" style={s.page}>
        <View style={s.head} fixed><View style={{ flexDirection: "row", alignItems: "center" }}><Svg width={13} height={13} viewBox="0 0 28 28"><Path fill={C.navy} d="M14 0 28 9.5H0ZM0 12H16V16H0ZM0 18H9V22H0ZM0 24H16V28H0Z" /><Path fill={C.good} d="M18.5 12H28V16H18.5ZM11.5 18H28V22H11.5ZM18.5 24H28V28H18.5Z" /></Svg><Text style={{ marginLeft: 6, fontFamily: SERIF, fontSize: 12, color: C.navy }}>PropertyDNA</Text></View><Text style={r.meta.isDemo ? { color: C.attention, fontWeight: 700 } : {}}>{r.meta.isDemo ? "DEMO REPORT: every record here is fictional" : `Report ${reference}, version ${version}`}</Text></View>
        <View style={s.foot} fixed><Text>Research, not legal, tax or investment advice.</Text><Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} /></View>

        <View style={{ backgroundColor: C.navy, borderRadius: 16, padding: 24, marginTop: 10, color: "#fff" }}>
          <Text style={{ fontSize: 11, color: "#C6D8F0" }}>Property DNA report</Text>
          <Text style={{ fontFamily: SERIF, fontSize: 36, fontWeight: 400, lineHeight: 1.05, marginTop: 6 }}>{p.projectName}</Text>
          <Text style={{ fontSize: 11, color: "#C6D8F0", marginTop: 5 }}>{PROPERTY_TYPES[p.type]} at {[p.location.sector, p.location.locality, p.location.city, p.location.state].filter(Boolean).join(", ")}</Text>
          <Strand checks={r.coverage.checks.filter((c) => c.state !== "not_applicable").map((c) => (["verified", "partial", "conflicting"].includes(c.state) ? LIT[c.tone] : LIT.unknown))} />
          <View style={{ flexDirection: "row", marginTop: 14 }}>
            <View style={{ width: 156 }}><Text style={{ fontFamily: SERIF, fontSize: 66, fontWeight: 400, lineHeight: 1 }}>{sc.overall ?? "–"}</Text><Text style={{ fontSize: 8.5, color: "#C6D8F0" }}>{sc.overall === null ? "Score not calculated" : "Property DNA score, out of 100"}</Text></View>
            <View style={{ flex: 1 }}><Text style={{ fontSize: 15, fontWeight: 700, color: sc.outcome === "favourable" ? LIT.good : sc.outcome === "high_risk" ? LIT.critical : sc.outcome === "insufficient" ? "#C6D8F0" : LIT.attention }}>{OUTCOMES[sc.outcome]}</Text><Text style={{ marginTop: 2 }}>{sc.outcomeReason}</Text>{sc.cap ? <Text style={{ color: LIT.critical, fontWeight: 600, marginTop: 3 }}>Held at {sc.cap.limit}. {sc.cap.reason}.</Text> : null}
              <Text style={{ marginTop: 8, color: "#C6D8F0" }}>We found records for {r.coverage.covered} of {r.coverage.total} checks.</Text></View>
          </View>
        </View>

        <H2>Executive summary</H2><Text>{r.summary}</Text>
        <View style={{ marginTop: 8 }}><Rows rows={[["Offered price", p.totalPrice ? formatShort(p.totalPrice) : "Not confirmed"], ["Comparable range", r.price.marketLow ? `${formatShort(r.price.marketLow)} to ${formatShort(r.price.marketHigh!)}` : "Not enough data"], ["Purpose", OBJECTIVES[p.objective]], ["Status", PROPERTY_STATUSES[p.status]], ["Research coverage", `${r.coverage.covered} of ${r.coverage.total} checks`], ["Records checked", r.meta.researchedTo ? `Up to ${formatDate(r.meta.researchedTo)}` : "None yet"], ["Reviewed by an analyst", r.meta.expertReviewed ? "Yes" : "No"]]} /></View>
        <H3>What to do next</H3><Bullets items={r.nextSteps} />

        <H2>Property DNA score</H2><Text style={s.muted}>Scores come from fixed rules applied to the evidence, never from an AI.</Text>
        {sc.categories.map((c) => <View key={c.category} style={s.item} wrap={false}><View style={{ flexDirection: "row", justifyContent: "space-between" }}><Text style={s.bold}>{c.label} ({c.weight}%)</Text><Text style={s.bold}>{c.score ?? "Not scored"}</Text></View><Text style={s.muted}>{c.explanation}</Text></View>)}

        <H2>Hidden risks</H2>
        {r.risks.length ? r.risks.map((f) => <View key={f.id} style={s.item} wrap={false}><Text style={s.bold}><Text style={{ color: f.severity === "critical" || f.severity === "high" ? C.critical : C.attention }}>{SEVERITIES[f.severity]}: </Text>{f.title}</Text><Text style={s.muted}>{f.evidence}{f.metrics.financialImpactInr ? ` Possible cost ${formatINR(f.metrics.financialImpactInr)}${f.metrics.financialImpactNote ? `, based on ${f.metrics.financialImpactNote}` : ""}.` : ""}</Text>{f.recommendedAction ? <Text>What to do: {f.recommendedAction}</Text> : null}<Text style={s.small}>{VERIFICATION[f.status]}. {f.sourceName}</Text></View>) : <Text style={s.muted}>No concerns are documented. Read the missing information too.</Text>}

        <H2>Developer DNA</H2><Findings r={r} cats={["developer"]} />
        <H2>Legal and regulatory DNA</H2><Text style={[s.muted, { marginBottom: 4 }]}>Public-record research can&apos;t establish clear title. Have a property lawyer review the documents before you sign.</Text>
        <Rows rows={r.coverage.checks.filter((c) => c.category === "legal").map((c) => [c.label, `${STATE[c.state]}${c.tone === "critical" || (c.tone === "attention" && c.state !== "conflicting") ? ", with a concern" : ""}`])} /><Findings r={r} cats={["legal"]} />

        <H2>Price and costs</H2>
        <Rows rows={[[`Rate on ${r.price.rateBasis.toLowerCase()}`, r.price.ratePerSqft ? formatRate(r.price.ratePerSqft) : "Not known"], ["Rate on carpet area", r.price.carpetRate ? formatRate(r.price.carpetRate) : "Not known"], ...(b ? [[`Median of ${b.count} ${b.kind === "asking" ? "asking prices" : "registered sales"}`, formatRate(b.mid)], ["Your offer against the median", `${Math.abs(r.price.premium!).toFixed(1)}% ${r.price.premium! >= 0 ? "above" : "below"}`]] as [string, string][] : [["Comparison", "Not enough like-for-like prices"]] as [string, string][])]} />
        {r.costs ? <View><H3>Estimated acquisition cost</H3><Rows rows={[...r.costs.lines.map((l) => [l.label, l.amount === null ? "Not known" : formatINR(l.amount)] as [string, string]), ["Estimated total", formatINR(r.costs.total)]]} />{r.costs.notes.map((x) => <Text key={x} style={[s.small, { marginTop: 3 }]}>{x}</Text>)}</View> : null}

        <H2>Location DNA</H2><Findings r={r} cats={["location"]} />
        <H2>Construction and delivery</H2><Findings r={r} cats={["construction"]} />
        <H2>Investment DNA</H2>
        <Rows rows={[["Estimated rent", r.investment.monthlyRent ? `${formatINR(r.investment.monthlyRent)} a month` : "No evidence"], ["Gross rental yield", r.investment.grossYield !== null ? `${r.investment.grossYield.toFixed(1)}%` : "Not calculated"], ["Net rental yield", r.investment.netYield !== null ? `${r.investment.netYield.toFixed(1)}%` : "Not calculated"], ...r.investment.scenarios.map((x) => [`${x.label}, ${x.growthPct}% a year`, `${formatShort(x.year5)} in 5 years, ${formatShort(x.year10)} in 10`] as [string, string])]} />
        <Text style={[s.small, { marginTop: 4 }]}>Projections are arithmetic on fixed growth rates. They are not forecasts, and no return is guaranteed.</Text><Findings r={r} cats={["investment", "liquidity"]} />

        <H2>Negotiation intelligence</H2>
        {n.opening ? <Rows rows={[["Suggested opening offer", formatShort(n.opening)], ["Supported range", `${formatShort(n.targetLow!)} to ${formatShort(n.targetHigh!)}`]]} /> : null}<Text style={{ marginTop: 5 }}>{n.basis} No saving is guaranteed.</Text>
        <H3>Talking points</H3><Bullets items={n.points} /><H3>Charges to question</H3><Bullets items={n.questionCharges} /><H3>Questions to ask</H3><Bullets items={n.questions} /><H3>Documents to request</H3><Bullets items={n.documents} />
        <H3>How you could put it</H3>{n.script.map((x) => <Text key={x} style={{ marginBottom: 3 }}>{x}</Text>)}

        <H2>Final assessment</H2><Text style={{ fontWeight: 700, color: outcomeColor }}>{OUTCOMES[sc.outcome]}</Text><Text>{sc.outcomeReason}</Text>
        {r.checklist.map((c) => <View key={c.stage}><H3>{c.stage}</H3>{c.items.map((x) => <View key={x} style={{ flexDirection: "row", marginBottom: 4 }} wrap={false}><View style={{ width: 9, height: 9, borderWidth: 0.9, borderColor: C.muted, marginRight: 7, marginTop: 3 }} /><Text style={{ flex: 1 }}>{x}</Text></View>)}</View>)}

        <H2>Sources and methodology</H2>
        <H3>Missing information</H3>{r.missing.length ? <Bullets items={r.missing} /> : <Text>Nothing is missing.</Text>}{r.conflicts.length ? <View><H3>Conflicting records</H3><Bullets items={r.conflicts} /></View> : null}
        <H3>Sources</H3><Bullets items={[...new Set(r.findings.filter((f) => f.status !== "not_applicable").map((f) => `${f.sourceName}, checked ${formatDate(f.retrievedAt)}${f.sourceUrl && !r.meta.isDemo ? `. ${f.sourceUrl}` : ""}`))]} />
        <H3>Limits of this report</H3><Bullets items={r.limitations} />
      </Page>
    </Document>
  );
}
export const renderReportPdf = (r: ReportContent, m: { reference: string; version: number }) => renderToBuffer(<ReportDocument r={r} {...m} />);
