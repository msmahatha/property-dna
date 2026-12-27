/**
 * Every research source sits behind the same interface. A provider either returns findings with a source,
 * or says plainly that it isn't connected, which queues the check for an analyst. Nothing here invents data.
 */
import type { Comparable, Finding, PropertyInput } from "../domain/types";
import { demoByKey } from "../demo/fixtures";
import { isDemo } from "../env";

export type Step = "identify" | "developer" | "registrations" | "comparables" | "location" | "costs" | "preliminary";
export const STEPS: { step: Step; label: string }[] = [
  { step: "identify", label: "Identifying property" }, { step: "developer", label: "Checking developer information" }, { step: "registrations", label: "Reviewing available registrations" },
  { step: "comparables", label: "Analysing comparable prices" }, { step: "location", label: "Reviewing location" }, { step: "costs", label: "Calculating additional expenses" }, { step: "preliminary", label: "Preparing preliminary findings" },
];

export interface ResearchContext { property: PropertyInput; propertyId: string; sampleKey: string | null }
export type NewFinding = Omit<Finding, "id" | "propertyId">;
export type ProviderResult =
  | { state: "ok"; findings: NewFinding[]; comparables?: Omit<Comparable, "id">[] }
  | { state: "not_connected"; reason: string };
export interface ResearchProvider { key: string; step: Step; run(ctx: ResearchContext): Promise<ProviderResult> }

const notConnected = (key: string, step: Step, reason: string): ResearchProvider => ({ key, step, run: async () => ({ state: "not_connected", reason }) });
const MANUAL = "No authorised automatic access. An analyst looks this up.";
const LICENCE = "Needs a data licence. Until then an analyst enters it.";

const customerAnswers: ResearchProvider = {
  key: "customer-answers", step: "registrations",
  async run({ property: p }) {
    const said = (k: string) => p.details.find((d) => d.key === k)?.value;
    const at = new Date().toISOString(), out: NewFinding[] = [];
    const add = (checkKey: string, category: NewFinding["category"], title: string, description: string, polarity: NewFinding["polarity"], severity: NewFinding["severity"], evidence: string, recommendedAction = "") =>
      out.push({ checkKey, category, title, description, polarity, severity, evidence, recommendedAction, claimType: "statement", sourceName: "Your answers", sourceUrl: null, documentId: null, retrievedAt: at, confidence: "low", status: "user_provided", metrics: {} });
    const isNew = p.status === "pre_launch" || p.status === "under_construction";
    if (said("rera")) add("rera_registration", "legal", "RERA number supplied", "You gave us a RERA number. It hasn't been matched to the portal yet.", "neutral", "informational", said("rera")!, "Match the number to this exact project and phase.");
    else if (p.status === "pre_launch" && p.type !== "agricultural_land") add("rera_registration", "legal", "Pre-launch offer without a RERA number", "Projects that need RERA registration can't be advertised or sold before they are registered.", "concern", "high", "You said the project is pre-launch and gave no RERA number.", "Ask for the RERA number before you pay anything, including an expression of interest.");
    if (said("oc") === "No") add("occupancy_certificate", "legal", "Occupancy certificate not available, by your account", "Without it, the building isn't certified as fit to live in, and loans and utility connections can be harder to get.", "concern", "high", "You answered No.", "Ask why it is missing, and speak to a property lawyer before you pay.");
    if (said("layout_approval") === "No") add("layout_approval", "legal", "Layout not approved, by your account", "Plots in an unapproved layout can be refused building permission and bank loans.", "concern", "high", "You answered No.", "Ask the local authority whether the layout can be regularised.");
    if (said("road_access") === "No") add("road_access", "location", "No direct road access, by your account", "Access may depend on a neighbour's land.", "concern", "high", "You answered No.", "Get a registered right of way before you buy.");
    if (p.type === "residential_plot" && said("land_class") === "Agricultural") add("land_classification", "legal", "Plot still classed as agricultural, by your account", "Building a home usually needs a land-use conversion first, and some states limit who can buy farmland.", "concern", "high", "You said the land is classified as agricultural.", "Ask for the conversion order that covers this plot.");
    if (said("loan") === "Yes") add("encumbrance", "legal", "Seller has a loan on the property", "The lender holds the original title papers until the loan is closed.", "concern", "medium", "You answered Yes.", "Agree how the loan will be closed, and get the lender's no-objection letter.");
    if (isNew && said("possession")) add("rera_possession_date", "legal", "Possession date supplied", `You were told ${said("possession")}. Compare it with the date registered with RERA.`, "neutral", "informational", said("possession")!);
    return { state: "ok", findings: out };
  },
};

export const PROVIDERS: ResearchProvider[] = [
  notConnected("state-rera", "registrations", MANUAL), notConnected("mca", "developer", LICENCE), notConnected("land-records", "registrations", MANUAL),
  notConnected("registration-transactions", "comparables", LICENCE), notConnected("development-authority", "registrations", MANUAL), notConnected("municipal", "registrations", MANUAL),
  notConnected("consumer-commission", "developer", MANUAL), notConnected("ecourts", "registrations", MANUAL), notConnected("insolvency", "developer", MANUAL),
  notConnected("environment", "registrations", MANUAL), notConnected("maps", "location", "Distances are entered by an analyst."), notConnected("air-quality", "location", MANUAL),
  notConnected("market-data", "comparables", LICENCE), notConnected("developer-disclosures", "developer", MANUAL), customerAnswers,
];

/** Fictional research for the three sample properties. Unreachable unless APP_MODE=demo and the property is a sample. */
const sampleProvider = (step: Step): ResearchProvider => ({
  key: "demo-sample", step,
  async run({ sampleKey }) {
    const d = isDemo() ? demoByKey(sampleKey) : null;
    if (!d) throw new Error("Sample research requested outside demo mode");
    const cats: Partial<Record<Step, string[]>> = { developer: ["developer"], registrations: ["legal", "construction"], comparables: ["price", "investment", "liquidity"], location: ["location"] };
    return { state: "ok", findings: d.findings.filter((f) => cats[step]?.includes(f.category)), comparables: step === "comparables" ? d.comparables : [] };
  },
});

export function providersFor(step: Step, ctx: ResearchContext, enabled: Set<string>): ResearchProvider[] {
  if (isDemo() && ctx.sampleKey) return ["developer", "registrations", "comparables", "location"].includes(step) ? [sampleProvider(step)] : [];
  return PROVIDERS.filter((p) => p.step === step && enabled.has(p.key));
}
