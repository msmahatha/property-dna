/**
 * Fictional data. Every developer, project, locality, record and number here is invented.
 * Used only when APP_MODE=demo and on /sample-report, and always shown with a label saying so.
 */
import { buildReport, type ReportContent } from "../domain/report";
import { DEFAULT_WEIGHTS } from "../domain/scoring";
import { PROPERTY_STATUSES } from "../domain/types";
import type { Assumptions, Comparable, Finding, FindingMetrics, Polarity, Severity, Verification, ClaimType, Category, Confidence } from "../domain/types";
import { parseAnswer, QUESTIONS, toPropertyInput, type Answers } from "../intake/flow";
import { checkByKey } from "../domain/checks";

export type DemoFinding = Omit<Finding, "id" | "propertyId">;
export interface DemoProperty { key: string; label: string; raw: Record<string, unknown>; findings: DemoFinding[]; comparables: Omit<Comparable, "id">[]; assumptions: Assumptions }

const SRC = "Demo record (fictional)";
const URL = "https://example.com/propertydna-demo-record";
const DATE = "2026-12-01T06:00:00.000Z";

function f(checkKey: string, title: string, description: string, polarity: Polarity, severity: Severity, evidence: string,
  o: { action?: string; status?: Verification; claim?: ClaimType; metrics?: FindingMetrics; source?: string } = {}): DemoFinding {
  const status = o.status ?? "verified";
  const confidence: Confidence = status === "verified" ? "high" : status === "partially_verified" ? "medium" : "low";
  return {
    category: checkByKey(checkKey)!.category as Category, checkKey, title, description, polarity, claimType: o.claim ?? "record", sourceName: `${o.source ?? "Public record"}, ${SRC.toLowerCase()}`,
    sourceUrl: URL, documentId: null, retrievedAt: DATE, evidence, confidence, status, severity, recommendedAction: o.action ?? "", metrics: o.metrics ?? {},
  };
}
const comps = (kind: "asking" | "registered", areaBasis: Comparable["areaBasis"], prefix: string, rows: [number, number, string][]): Omit<Comparable, "id">[] =>
  rows.map(([areaSqft, ratePerSqft, observedOn], i) => ({ kind, areaBasis, label: `${prefix} ${i + 1}`, areaSqft, ratePerSqft, observedOn, sourceName: SRC, sourceUrl: URL }));

export const DEMO: DemoProperty[] = [
  {
    key: "noida", label: "Zervanya Skyline, Noida",
    raw: {
      project: "Zervanya Skyline", developer: "Zervanya Habitat", location: { state: "Uttar Pradesh", city: "Noida", locality: "Sector 209", sector: "Plot GH-7", pin: "201399" },
      price: "1.80 Cr", inclusions: "base_only", type: "apartment", size: "1850 sq ft", area_basis: "super_built_up", carpet_area: "1180", status: "under_construction", purpose: "long_term",
      bhk: "3 BHK", tower: "Tower C, Phase 2", floor: "14 of 28", possession: "June 2027", parking: "extra", rera: "DEMO-UP-000209", documents: "__skipped",
    },
    findings: [
      f("entity_identity", "Developer matched to a registered company", "The seller on the quotation is Zervanya Habitat Private Limited, the same company named on the project registration.", "positive", "informational", "Company name and registration number match on both records."),
      f("company_registration", "Company is active with filings up to date", "Annual filings were made for each of the last five years.", "positive", "informational", "Company master data shows status active and the latest balance sheet filed for 2025-26.", { source: "Company register" }),
      f("delivery_record", "Two of five past projects were handed over late", "The delays were 14 and 19 months. The three other projects were delivered within six months of the registered date.", "concern", "medium", "Registered completion dates compared with occupancy certificate dates for five projects.", { action: "Ask for a delay compensation clause at the RERA interest rate, with no builder-only exceptions." }),
      f("consumer_complaints", "Four buyer complaints on one earlier project", "The complaints say interest for late possession was not paid. Two were settled and two are pending. A pending complaint is an allegation, not a finding against the developer.", "concern", "low", "Case list for an earlier project, two entries marked disposed as settled.", { claim: "allegation", status: "partially_verified", action: "Ask the developer how the two pending complaints are being resolved." }),
      f("insolvency", "No insolvency proceedings found", "No announcement or order names this company.", "positive", "informational", "Search by exact company name and registration number returned no result.", { source: "Insolvency register" }),
      f("rera_registration", "Phase 2 is registered with RERA", "The registration covers Tower C and is valid until 31 March 2028.", "positive", "informational", "Registration DEMO-UP-000209 lists towers C, D and E.", { source: "RERA portal" }),
      f("rera_possession_date", "Registered possession date is nine months later than you were told", "You were told June 2027. The registered completion date, after one extension, is 31 March 2028.", "concern", "high", "Project page shows original date 30 June 2027 and one extension granted in September 2026.", { source: "RERA portal", action: "Get the 31 March 2028 date and the compensation terms written into the agreement before you pay anything.", metrics: { financialImpactInr: 342000, financialImpactNote: "nine months of rent at ₹38,000" } }),
      f("project_approvals", "Building plan is sanctioned", "The sanctioned plan covers 28 floors, matching the brochure.", "positive", "informational", "Sanction letter reference listed among project documents.", { source: "Development authority" }),
      f("environmental_clearance", "Environmental clearance is on record", "Clearance was granted for the full site, with standard conditions.", "positive", "informational", "Clearance letter dated 2023 covers the plot number.", { source: "Clearance portal" }),
      f("litigation", "One land compensation case is pending", "Former landowners have asked for higher compensation from the authority. The project is not a party, but costs are sometimes passed to buyers.", "concern", "medium", "Case status shows the next hearing listed, no stay order recorded.", { status: "partially_verified", source: "Court records", action: "Ask a property lawyer to read the case file. Ask the developer to cap any later land-cost recovery." }),
      f("occupancy_certificate", "Occupancy certificate is not due yet", "The tower is still being built.", "neutral", "informational", "Project status is under construction.", { status: "not_applicable" }),
      f("completion_certificate", "Completion certificate is not due yet", "The tower is still being built.", "neutral", "informational", "Project status is under construction.", { status: "not_applicable" }),
      f("comparable_asking", "Asking prices found for six similar homes", "All are 3 BHK homes within 2 km, compared on super built-up area.", "neutral", "informational", "Six listings observed in November 2026."),
      f("registered_sales", "Four registered sales found nearby", "All were registered in the last nine months and are compared on carpet area.", "neutral", "informational", "Four sale deeds with stated carpet area."),
      f("road_access", "On a 45 m sector road with expressway access", "The expressway entry is 3.2 km away.", "positive", "informational", "Measured on the sector map.", { metrics: { distanceKm: 3.2, infrastructureStage: "operational" } }),
      f("public_transport", "Nearest metro station is 4.6 km away", "There is no direct feeder bus at present.", "concern", "low", "Measured by road to the nearest working station.", { metrics: { distanceKm: 4.6, infrastructureStage: "operational" }, action: "Test the commute at the time you would travel." }),
      f("planned_infrastructure", "The metro extension in the brochure is only proposed", "The extension appears in a planning study. It has no approved funding or start date.", "concern", "medium", "Planning study lists the corridor as proposed.", { metrics: { infrastructureStage: "proposed" }, action: "Give it no value when you decide on price." }),
      f("social_infrastructure", "Two schools and a hospital within 5 km", "All three are open.", "positive", "informational", "Distances measured by road.", { metrics: { infrastructureStage: "operational" } }),
      f("employment", "Office parks within 8 km", "The nearest large office cluster is 7.5 km away.", "positive", "informational", "Measured by road.", { metrics: { distanceKm: 7.5 } }),
      f("flood", "Site is outside the mapped flood zone", "The mapped river flood boundary is 2.9 km away.", "positive", "informational", "Flood zone map overlay."),
      f("air_noise", "Winter air quality is poor", "The nearest monitoring station is 6 km away, so conditions at the site may differ.", "concern", "low", "Station averages for November to January.", { status: "partially_verified", action: "Budget for air purification if anyone in the family has a breathing condition." }),
      f("construction_progress", "Structure is at floor 19 of 28", "The latest quarterly update matches photographs from the same month.", "positive", "informational", "Quarterly progress report, September 2026.", { source: "RERA portal" }),
      f("delivery_timeline", "Work is about five months behind the original plan", "At the current pace, the structure would finish in mid-2027.", "concern", "medium", "Planned and actual floor completion in the last four quarterly reports.", { source: "RERA portal", action: "Choose a construction-linked payment plan, not a time-linked one." }),
      f("rent_evidence", "Similar homes rent for about ₹38,000 a month", "Based on five rental listings for 3 BHK homes nearby.", "neutral", "informational", "Five listings, ₹34,000 to ₹42,000.", { status: "partially_verified", metrics: { monthlyRent: 38000 } }),
      f("appreciation_history", "Asking prices rose about 7% a year over five years", "Growth was uneven and mostly came in the last two years.", "neutral", "informational", "Yearly median asking price for the sector.", { status: "partially_verified", metrics: { historicalAppreciationPct: 7 } }),
      f("resale_demand", "Resale activity is moderate", "Forty-one resale deeds were registered in the sector in the last year.", "positive", "informational", "Count of resale registrations."),
      f("supply_pipeline", "About 3,200 homes are due nearby within two years", "New supply can hold back both rent and resale prices.", "concern", "medium", "Registered projects within 3 km and their unit counts.", { source: "RERA portal", action: "Plan to hold for at least five years." }),
    ],
    comparables: [
      ...comps("asking", "super_built_up", "3 BHK listing, Sector 209 area", [[1780, 9050, "2026-11-04"], [1820, 8800, "2026-11-09"], [1900, 9200, "2026-11-12"], [1865, 9600, "2026-11-18"], [1750, 8650, "2026-11-20"], [1840, 9300, "2026-11-25"]]),
      ...comps("registered", "carpet", "3 BHK sale deed, Sector 209 area", [[1150, 13600, "2026-04-14"], [1190, 14100, "2026-06-22"], [1210, 13900, "2026-08-30"], [1165, 14450, "2026-10-11"]]),
    ],
    assumptions: { monthlyMaintenance: 5550, annualPropertyTax: 12000, vacancyPct: 8, parkingCharge: 450000, clubhouseCharge: 200000, maintenanceDeposit: 133200, otherCharges: [{ label: "Preferred location charge", amount: 185000 }, { label: "Power backup and connection", amount: 90000 }], growth: { downside: -2, conservative: 3, moderate: 5, optimistic: 8 } },
  },
  {
    key: "bengaluru", label: "Oruvanta Courtyard, Bengaluru",
    raw: {
      project: "Oruvanta Courtyard", developer: "Oruvanta Homes", location: { state: "Karnataka", city: "Bengaluru", locality: "Nandivana Layout", sector: "9th Cross", pin: "560999" },
      price: "1.25 crore", inclusions: "base_only", type: "apartment", size: "1290 sq ft", area_basis: "super_built_up", carpet_area: "905", status: "ready", purpose: "rental",
      bhk: "2 BHK", tower: "Block A", floor: "4 of 9", parking: "yes", rera: "DEMO-KA-004471", oc: "yes", documents: "__skipped",
    },
    findings: [
      f("entity_identity", "Developer matched to a registered company", "Oruvanta Homes LLP is the promoter named on the project registration.", "positive", "informational", "Names match across both records."),
      f("company_registration", "Registration is active", "Annual returns are filed up to 2025-26.", "positive", "informational", "Register shows status active.", { source: "Company register" }),
      f("delivery_record", "All four past projects were handed over within four months of the registered date", "The average delay was two months.", "positive", "informational", "Registered dates compared with occupancy certificates for four projects."),
      f("regulatory_action", "No penalty orders found", "No order names this promoter.", "positive", "informational", "Order search by promoter name.", { source: "RERA portal" }),
      f("consumer_complaints", "One complaint, settled in 2024", "It concerned a parking allotment.", "neutral", "informational", "Case marked as settled."),
      f("insolvency", "No insolvency proceedings found", "No announcement or order names this firm.", "positive", "informational", "Search returned no result.", { source: "Insolvency register" }),
      f("rera_registration", "Project was registered and is marked complete", "The completion filing was accepted in March 2025.", "positive", "informational", "Project page status is complete.", { source: "RERA portal" }),
      f("project_approvals", "Plan sanction is on record", "The building has nine floors, as sanctioned.", "positive", "informational", "Sanction number listed.", { source: "Municipal authority" }),
      f("occupancy_certificate", "Occupancy certificate was issued for all blocks", "It is dated February 2025.", "positive", "informational", "Certificate reference listed among project documents.", { source: "Municipal authority" }),
      f("completion_certificate", "Completion certificate is on record", "It covers blocks A and B.", "positive", "informational", "Certificate reference listed.", { source: "Municipal authority" }),
      f("litigation", "No case found against the project or land", "The search covered the promoter, project name and survey number.", "positive", "informational", "No matching result.", { status: "partially_verified", source: "Court records" }),
      f("encumbrance", "Property account classification needs checking", "One record lists the unit under the main register and another under the secondary register. This affects loans and resale.", "concern", "medium", "Two property account extracts with different classifications.", { status: "conflicting", action: "Ask the seller for the latest property account extract and have a lawyer confirm the classification." }),
      f("comparable_asking", "Asking prices found for seven similar homes", "All are 2 BHK homes within 1.5 km, compared on super built-up area.", "neutral", "informational", "Seven listings observed in November 2026."),
      f("road_access", "On a 12 m internal road", "The main road is 600 m away and is congested at peak hours.", "concern", "low", "Measured on the layout plan.", { action: "Visit at 9 am and 7 pm on a weekday." }),
      f("public_transport", "Metro station within 1.1 km", "The station is working.", "positive", "informational", "Walking distance.", { metrics: { distanceKm: 1.1, infrastructureStage: "operational" } }),
      f("social_infrastructure", "Hospital, schools and shops within 2 km", "All are open.", "positive", "informational", "Distances measured by road.", { metrics: { infrastructureStage: "operational" } }),
      f("employment", "Two office clusters within 6 km", "This supports rental demand.", "positive", "informational", "Measured by road."),
      f("water", "Building depends on tankers in summer", "Residents' meeting notes mention tanker supply from March to June. Borewell yield drops in those months.", "concern", "medium", "Two sets of meeting notes from 2025 and 2026.", { status: "partially_verified", action: "Ask for the last two summers' water bills and the maintenance surcharge.", metrics: { financialImpactInr: 18000, financialImpactNote: "a year of tanker surcharges, from the meeting notes" } }),
      f("flood", "Not in a listed flooding hotspot", "The nearest listed hotspot is 2.4 km away.", "positive", "informational", "City flooding hotspot list."),
      f("delivery_timeline", "Handed over two months after the registered date", "Block A was handed over in March 2025.", "positive", "informational", "Registered date and certificate date compared.", { source: "RERA portal" }),
      f("build_condition", "Seepage recorded in the basement", "It was treated in 2026. No recurrence is recorded since.", "concern", "low", "Residents' meeting notes.", { status: "partially_verified", action: "Inspect the basement after rain and ask for the repair warranty." }),
      f("rent_evidence", "Similar homes rent for about ₹42,000 a month", "Based on eight rental listings and three lease copies.", "neutral", "informational", "₹39,000 to ₹45,000.", { metrics: { monthlyRent: 42000 } }),
      f("appreciation_history", "Asking prices rose about 6% a year over five years", "Growth was steady.", "neutral", "informational", "Yearly median asking price.", { status: "partially_verified", metrics: { historicalAppreciationPct: 6 } }),
      f("resale_demand", "Resale homes sell in about two months", "Based on listing and sale dates for twelve homes.", "positive", "informational", "Median time on market 63 days."),
      f("rental_demand", "Rental demand is strong", "Typical vacancy between tenants is three weeks.", "positive", "informational", "Based on eleven re-lettings.", { status: "partially_verified" }),
    ],
    comparables: comps("asking", "super_built_up", "2 BHK listing, Nandivana area", [[1250, 9500, "2026-11-02"], [1310, 9900, "2026-11-06"], [1275, 9750, "2026-11-11"], [1340, 9400, "2026-11-14"], [1290, 10100, "2026-11-19"], [1220, 9650, "2026-11-23"], [1305, 9850, "2026-11-28"]]),
    assumptions: { monthlyMaintenance: 4500, annualPropertyTax: 9500, vacancyPct: 5, maintenanceDeposit: 65000, growth: { downside: -1, conservative: 3, moderate: 5, optimistic: 7 } },
  },
  {
    key: "hyderabad", label: "Kshetrika Greens, Hyderabad",
    raw: {
      project: "Kshetrika Greens", developer: "Kshetrika Landcraft", location: { state: "Telangana", city: "Hyderabad", locality: "Suryapalle", sector: "Plot 118", pin: "500999" },
      price: "72 lakh", inclusions: "base_only", type: "residential_plot", size: "240 sq yd", status: "vacant_land", purpose: "long_term", rera: "__skipped",
      survey: "Sy. No. 412/A (demo)", land_class: "unknown", layout_approval: "yes", road_access: "yes", authority: "Demo Metropolitan Authority", documents: "__skipped",
    },
    findings: [
      f("entity_identity", "Seller is a partnership, not the company in the brochure", "The brochure names Kshetrika Landcraft Private Limited. The draft deed names a partnership with a similar name.", "concern", "medium", "Names compared between brochure and draft deed.", { action: "Ask who will sign the deed and why the names differ. Do not pay into any other account." }),
      f("company_registration", "Company was registered 14 months ago", "Only one annual filing is available, so there is little history to judge.", "concern", "low", "Incorporation date on the company register.", { source: "Company register", action: "Ask for the promoters' earlier projects by name." }),
      f("delivery_record", "One earlier layout was completed", "Roads and drains were finished about a year late.", "concern", "medium", "Layout completion letter compared with the promised date.", { status: "partially_verified", action: "Visit the earlier layout and speak to plot owners." }),
      f("rera_registration", "The advertised RERA number belongs to another project", "The number printed on the brochure returns a different layout in another district. No registration was found for Kshetrika Greens.", "concern", "critical", "Portal result for the advertised number shows a different project name and survey number.", { source: "RERA portal", action: "Do not pay a token amount until the promoter shows a valid registration for this exact layout." }),
      f("layout_approval", "Layout approval covers 9 of 14 acres", "Plot 118 falls in the part with no approval on record.", "concern", "critical", "Approved layout drawing ends at plot 96.", { source: "Development authority", action: "Ask for a revised approval that includes plot 118. Without it, building permission and loans may be refused." }),
      f("land_classification", "Part of the survey number is still agricultural", "Conversion is recorded for 9 acres only.", "concern", "high", "Land record extract for the survey number.", { source: "Land records", action: "Get the conversion order that covers your plot." }),
      f("encumbrance", "One mortgage entry is still open", "The entry from 2024 has no release recorded.", "concern", "high", "Encumbrance statement for the survey number.", { source: "Registration department", action: "Ask for the lender's release deed before you sign." }),
      f("litigation", "No case found for the survey number", "The search covered the district court only.", "positive", "informational", "No matching result.", { status: "partially_verified", source: "Court records" }),
      f("comparable_asking", "Asking prices found for five similar plots", "All are approved plots within 3 km.", "neutral", "informational", "Five listings observed in November 2026."),
      f("road_access", "Approach road is 9 m wide", "The brochure describes a 12 m road.", "concern", "low", "Measured on the village map.", { action: "Measure the road at the site before you agree a price." }),
      f("public_transport", "Nearest rail station is 11 km away", "Bus service is hourly.", "concern", "low", "Measured by road.", { metrics: { distanceKm: 11, infrastructureStage: "operational" } }),
      f("social_infrastructure", "Nearest hospital is 9 km away", "One primary school is within 3 km.", "neutral", "informational", "Measured by road."),
      f("water", "No piped water line yet", "The layout relies on a shared borewell.", "concern", "medium", "Utility map for the area.", { status: "partially_verified", action: "Ask when the piped connection is due and who pays." }),
      f("flood", "Plot sits near a lake buffer", "The mapped buffer line is about 40 m from plot 118.", "concern", "medium", "Lake boundary map overlay.", { status: "partially_verified", action: "Get a buffer clearance letter for your plot." }),
      f("planned_infrastructure", "Ring road junction is approved, not started", "Land acquisition is under way.", "neutral", "informational", "Authority project list.", { metrics: { infrastructureStage: "approved" } }),
      f("site_development", "Internal roads are laid on about 60% of the site", "The section with plot 118 is unpaved, with no drains.", "concern", "medium", "Site photographs, November 2026.", { action: "Tie part of the payment to finished roads, drains and power." }),
      f("appreciation_history", "Asking prices rose about 9% a year over three years", "This is based on few transactions and may not be reliable.", "neutral", "informational", "Yearly median asking price.", { status: "partially_verified", metrics: { historicalAppreciationPct: 9 } }),
      f("resale_demand", "Few resales are recorded", "Six resale deeds were registered in the village last year.", "concern", "medium", "Count of resale registrations.", { action: "Assume it could take a year or more to sell." }),
      f("supply_pipeline", "Many similar plots are on sale", "More than 900 plots are advertised within 5 km.", "concern", "low", "Count of listed plots.", { status: "partially_verified" }),
    ],
    comparables: comps("asking", "plot", "Approved plot, Suryapalle area", [[1800, 2900, "2026-11-03"], [2160, 2750, "2026-11-08"], [2400, 2850, "2026-11-13"], [1800, 3050, "2026-11-17"], [2700, 2700, "2026-11-24"]]),
    assumptions: { annualPropertyTax: 3000, otherCharges: [{ label: "Development charges", amount: 240000 }, { label: "Corpus fund", amount: 60000 }], growth: { downside: -4, conservative: 2, moderate: 6, optimistic: 10 } },
  },
];

export const demoByName = (name: string) => DEMO.find((d) => [d.label, d.raw.project as string].some((n) => n.toLowerCase() === name.trim().toLowerCase())) ?? null;
export const demoByKey = (key: string | null) => DEMO.find((d) => d.key === key) ?? null;

export function demoAnswers(d: DemoProperty): Answers {
  const a: Answers = {};
  for (const q of QUESTIONS) {
    if (q.when && !q.when(a)) continue;
    const p = parseAnswer(q, d.raw[q.key], a);
    if (!p.ok) throw new Error(`Demo ${d.key}/${q.key}: ${p.error}`);
    a[q.key] = { value: p.value, display: p.display };
  }
  return a;
}

export function sampleReport(key = "noida"): ReportContent {
  const d = demoByKey(key)!, property = toPropertyInput(demoAnswers(d));
  if ("missing" in property) throw new Error("Incomplete demo data");
  return buildReport({
    property, findings: d.findings.map((x, i) => ({ ...x, id: `sample-${key}-${i + 1}`, propertyId: `sample-${key}` })), comparables: d.comparables.map((c, i) => ({ ...c, id: `c${i}` })),
    assumptions: d.assumptions, weights: DEFAULT_WEIGHTS, isDemo: true, expertReviewed: false, now: "2026-12-05T06:00:00.000Z",
  });
}

/** The finding shown on each sample's card. Always one the free assessment or the public sample report shows too. */
const HEADLINE: Record<string, string> = { "Zervanya Skyline": "rera_possession_date", "Oruvanta Courtyard": "water", "Kshetrika Greens": "rera_registration" };
export const demoSamples = () => DEMO.map((d) => {
  const raw = d.raw as { project: string; type: string; bhk?: string; status: keyof typeof PROPERTY_STATUSES; location: { city: string } }, a = demoAnswers(d), hit = d.findings.find((x) => x.checkKey === HEADLINE[raw.project])!;
  return { label: d.label, name: raw.project, detail: `${raw.type === "residential_plot" ? "Plot" : "Flat"} in ${raw.location.city}`, price: a.price.display, facts: [raw.bhk, a.size.display, PROPERTY_STATUSES[raw.status].toLowerCase()].filter((x): x is string => !!x), found: { title: hit.title, serious: hit.severity === "high" || hit.severity === "critical" } };
});
