/** The conversation: which question comes next, how each answer is read, and how answers become a property record. */
import { isRegional, isUnit, parseArea, toSqft, unitLabel, type AreaUnit } from "../domain/area";
import { formatINR, formatShort, parseAmount, parsePrice } from "../domain/money";
import {
  AREA_BASES, OBJECTIVES, PRICE_INCLUSIONS, PROPERTY_STATUSES, PROPERTY_TYPES,
  type AreaBasis, type Objective, type PriceInclusions, type PropertyInput, type PropertyStatus, type PropertyType,
} from "../domain/types";

export const STATES = ["Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana","Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur","Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana","Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Andaman and Nicobar Islands","Chandigarh","Dadra and Nagar Haveli and Daman and Diu","Delhi","Jammu and Kashmir","Ladakh","Lakshadweep","Puducherry"];

export interface Answer { value: unknown; display: string }
export type Answers = Record<string, Answer>;
export type Option = { value: string; label: string };
export type Parsed = { ok: true; value: unknown; display: string } | { ok: false; error: string };
export type QuestionKind = "text" | "choice" | "location" | "area" | "upload";

export interface Question {
  key: string; label: string; kind: QuestionKind;
  prompt(a: Answers): string;
  help?(a: Answers): string | undefined;
  placeholder?: string;
  options?(a: Answers): Option[];
  optional?: boolean;
  when?(a: Answers): boolean;
  parse(raw: unknown, a: Answers): Parsed;
}

const v = <T,>(a: Answers, k: string) => a[k]?.value as T | undefined;
const opts = (o: Record<string, string>): Option[] => Object.entries(o).map(([value, label]) => ({ value, label }));
const type = (a: Answers) => v<PropertyType>(a, "type");
const status = (a: Answers) => v<PropertyStatus>(a, "status");
const isLand = (a: Answers) => type(a) === "residential_plot" || type(a) === "agricultural_land";
const isCommercial = (a: Answers) => ["commercial_office", "retail_shop", "industrial"].includes(type(a) ?? "");
const isBuilding = (a: Answers) => status(a) === "pre_launch" || status(a) === "under_construction";

const str = (raw: unknown) => (typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "");
const SKIP = /^(skip|not sure|don'?t know|do not know|unknown|no idea|n\/?a|pata nahi|pata nahin|nahi pata|पता नहीं)$/i;

function text(min: number, max: number, what: string) {
  return (raw: unknown): Parsed => {
    const s = str(raw);
    if (s.length < min) return { ok: false, error: `Enter ${what}.` };
    if (s.length > max) return { ok: false, error: `Keep ${what} under ${max} characters.` };
    return { ok: true, value: s, display: s };
  };
}

/** Accepts the option value, its label, or a sentence that mentions exactly one option. */
function choice(get: (a: Answers) => Option[], synonyms: Record<string, RegExp> = {}) {
  return (raw: unknown, a: Answers): Parsed => {
    const s = str(raw).toLowerCase(), list = get(a);
    const exact = list.find((o) => o.value === s || o.label.toLowerCase() === s);
    if (exact) return { ok: true, value: exact.value, display: exact.label };
    const hits = s ? list.filter((o) => s.includes(o.label.toLowerCase()) || synonyms[o.value]?.test(s)) : [];
    if (hits.length === 1) return { ok: true, value: hits[0].value, display: hits[0].label };
    return { ok: false, error: `Choose one of these: ${list.map((o) => o.label).join(", ")}.` };
  };
}

const yesNo = (key: string, label: string, prompt: string, when: (a: Answers) => boolean, extra?: Option[]): Question => {
  const o = [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }, ...(extra ?? []), { value: "unknown", label: "Not sure" }];
  return { key, label, kind: "choice", prompt: () => prompt, options: () => o, when, parse: choice(() => o, { yes: /\b(haan|han|yes|yep)\b/, no: /\b(nahi|nahin|no|nope)\b/, unknown: /not sure|don'?t know|pata/ }) };
};
const optionalText = (key: string, label: string, prompt: string, when: (a: Answers) => boolean, placeholder?: string): Question =>
  ({ key, label, kind: "text", prompt: () => prompt, optional: true, when, placeholder, parse: text(1, 120, `the ${label.toLowerCase()}`) });

const statusOptions = (a: Answers): Option[] => {
  const all = opts(PROPERTY_STATUSES);
  if (isLand(a)) return all.filter((o) => ["pre_launch", "resale", "vacant_land", "unknown"].includes(o.value));
  return all.filter((o) => o.value !== "vacant_land");
};

export interface LocationValue { state: string; city: string; locality: string; sector?: string; pin?: string }
interface PriceValue { kind: "total" | "rate" | "ambiguous"; amount?: number; ratePerSqft?: number; raw: string }
interface SizeValue { value: number; unit: AreaUnit }

export const QUESTIONS: Question[] = [
  { key: "project", label: "Project", kind: "text", prompt: () => "What is the name of the property or project?", placeholder: "Enter property or project name", parse: text(2, 120, "the property or project name") },
  {
    key: "developer", label: "Developer", kind: "text", prompt: () => "Who is the developer or builder?", placeholder: "Developer or builder name",
    options: () => [{ value: "unknown", label: "Unknown" }, { value: "individual", label: "Individual seller" }, { value: "na", label: "Not applicable" }],
    parse: (raw) => {
      const s = str(raw), l = s.toLowerCase();
      if (l === "unknown" || SKIP.test(s) && l !== "na" && l !== "n/a") return { ok: true, value: { kind: "unknown" }, display: "Unknown" };
      if (/^individual( seller| owner)?$/.test(l)) return { ok: true, value: { kind: "individual" }, display: "Individual seller" };
      if (/^(na|n\/a|not applicable)$/.test(l)) return { ok: true, value: { kind: "na" }, display: "Not applicable" };
      const t = text(2, 120, "the developer's name")(s);
      return t.ok ? { ...t, value: { kind: "named", name: t.value } } : t;
    },
  },
  {
    key: "location", label: "Location", kind: "location", prompt: () => "Where is the property located?",
    parse: (raw) => {
      const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
      const state = STATES.find((s) => s.toLowerCase() === str(o.state).toLowerCase());
      const city = str(o.city), locality = str(o.locality), sector = str(o.sector), pin = str(o.pin).replace(/\s/g, "");
      if (!state) return { ok: false, error: "Choose the state." };
      if (city.length < 2 || city.length > 60) return { ok: false, error: "Enter the city or district." };
      if (locality.length < 2 || locality.length > 80) return { ok: false, error: "Enter the locality or area." };
      if (sector.length > 120) return { ok: false, error: "Keep the sector or address under 120 characters." };
      if (pin && !/^[1-9]\d{5}$/.test(pin)) return { ok: false, error: "A PIN code has 6 digits and doesn't start with 0. You can also leave it blank." };
      const value: LocationValue = { state, city, locality, ...(sector && { sector }), ...(pin && { pin }) };
      return { ok: true, value, display: [sector, locality, city, state, pin].filter(Boolean).join(", ") };
    },
  },
  {
    key: "price", label: "Offered price", kind: "text", prompt: () => "What price has been offered to you?", placeholder: "85 lakh, 1.2 crore or 9000 per sq ft",
    help: () => "Write it the way you'd say it. A total or a rate per sq ft both work.",
    parse: (raw) => {
      const s = str(raw), p = parsePrice(s);
      if (!p.ok) return p;
      const value: PriceValue = p.kind === "rate" ? { kind: "rate", ratePerSqft: p.ratePerSqft, raw: s } : { kind: p.kind, amount: p.amount, raw: s };
      return { ok: true, value, display: p.kind === "rate" ? `${formatINR(p.ratePerSqft)} per sq ft` : p.kind === "ambiguous" ? formatINR(p.amount) : formatShort(p.amount) };
    },
  },
  {
    key: "price_basis", label: "Price is", kind: "choice", when: (a) => v<PriceValue>(a, "price")?.kind === "ambiguous",
    prompt: (a) => `Is ${a.price?.display} the total price or a rate per sq ft?`,
    options: () => [{ value: "total", label: "Total price" }, { value: "rate", label: "Rate per sq ft" }],
    parse: choice(() => [{ value: "total", label: "Total price" }, { value: "rate", label: "Rate per sq ft" }], { rate: /rate|per/, total: /total|full/ }),
  },
  {
    key: "inclusions", label: "Price includes", kind: "choice", prompt: () => "Does that include taxes and other charges?",
    options: () => opts(PRICE_INCLUSIONS), parse: choice(() => opts(PRICE_INCLUSIONS), { base_only: /\bbase\b|excluding|extra/, all_in: /all.?in|everything/, unknown: /not sure|don'?t know|pata/ }),
  },
  {
    key: "type", label: "Property type", kind: "choice", prompt: () => "What type of property is it?", options: () => opts(PROPERTY_TYPES),
    parse: choice(() => opts(PROPERTY_TYPES), { apartment: /\bflat\b|\bbhk\b|apartment/, independent_house: /\bhouse\b|\bkothi\b|bungalow/, villa: /villa/, residential_plot: /\bplot\b/, commercial_office: /\boffice\b/, retail_shop: /\bshop\b|showroom/, agricultural_land: /\bfarm|agricultur|khet/, industrial: /warehouse|factory|industrial/ }),
  },
  {
    key: "size", label: "Size", kind: "area", prompt: () => "What is the property size?",
    help: () => "Any unit works, including bigha, guntha, cent or kanal.",
    parse: (raw) => {
      let size: { value: number; unit: AreaUnit | null } | null = null;
      if (raw && typeof raw === "object") {
        const o = raw as { value?: unknown; unit?: unknown };
        const p = parseArea(String(o.value ?? "")), unit = String(o.unit ?? "");
        size = p ? { value: p.value, unit: isUnit(unit) ? unit : null } : null;
      } else size = parseArea(str(raw));
      if (!size) return { ok: false, error: "Enter the size as a number, for example 1,850." };
      if (!size.unit) return { ok: false, error: "Which unit is that in? For example 1,850 sq ft." };
      const sq = toSqft(size.value, size.unit);
      if (sq !== null && (sq < 50 || sq > 50_000_000)) return { ok: false, error: "That size looks out of range. Check the number and the unit." };
      return { ok: true, value: { value: size.value, unit: size.unit } satisfies SizeValue, display: `${size.value.toLocaleString("en-IN")} ${unitLabel(size.unit).toLowerCase()}` };
    },
  },
  {
    key: "unit_factor", label: "Local unit size", kind: "text", optional: true, placeholder: "Sq ft in one unit",
    when: (a) => { const s = v<SizeValue>(a, "size"); return !!s && isRegional(s.unit); },
    prompt: (a) => `How many sq ft is one ${unitLabel(v<SizeValue>(a, "size")!.unit).toLowerCase()} in your area?`,
    help: () => "This differs between states and districts, so we don't assume it. The seller or the local revenue office can confirm it. If you skip, we won't work out a rate per sq ft.",
    parse: (raw) => {
      const n = Number(str(raw).replace(/,/g, "").match(/\d+(?:\.\d+)?/)?.[0]);
      return n >= 10 && n <= 200000 ? { ok: true, value: n, display: `${n.toLocaleString("en-IN")} sq ft` } : { ok: false, error: "Enter the number of sq ft in one unit, for example 27,000." };
    },
  },
  {
    key: "area_basis", label: "Area measured as", kind: "choice", when: (a) => !isLand(a), prompt: () => "Which area is that?",
    help: () => "Carpet area is the floor you can use. Super built-up adds walls, balconies and a share of common areas.",
    options: () => opts(AREA_BASES), parse: choice(() => opts(AREA_BASES), { super_built_up: /super/, carpet: /carpet/, unknown: /not sure|don'?t know|pata/ }),
  },
  {
    key: "carpet_area", label: "Carpet area", kind: "text", optional: true, placeholder: "Carpet area in sq ft",
    when: (a) => !isLand(a) && ["built_up", "super_built_up", "unknown"].includes(v<string>(a, "area_basis") ?? ""),
    prompt: () => "Do you know the carpet area?", help: () => "It's on the RERA page and in the draft agreement. It makes the price comparison much more accurate.",
    parse: (raw, a) => {
      const p = parseArea(str(raw)), sq = p && toSqft(p.value, p.unit ?? "sqft");
      if (!sq || sq < 50) return { ok: false, error: "Enter the carpet area in sq ft, for example 1,180." };
      const s = v<SizeValue>(a, "size"), total = s && toSqft(s.value, s.unit, v<number>(a, "unit_factor"));
      if (total && sq > total) return { ok: false, error: "Carpet area can't be larger than the size you gave. Check both numbers." };
      return { ok: true, value: Math.round(sq * 100) / 100, display: `${Math.round(sq).toLocaleString("en-IN")} sq ft` };
    },
  },
  {
    key: "status", label: "Current status", kind: "choice", prompt: () => "What is the current status of the property?", options: statusOptions,
    parse: choice(statusOptions, { ready: /ready/, under_construction: /under.?construction|being built/, resale: /resale|second.?hand/, unknown: /not sure|don'?t know|pata/ }),
  },
  {
    key: "purpose", label: "Purpose", kind: "choice", prompt: () => "Why are you planning to purchase this property?", options: () => opts(OBJECTIVES),
    parse: choice(() => opts(OBJECTIVES), { personal: /live|self|family|personal|rehna|rehne/, rental: /\brent/, long_term: /long|invest/, short_term: /flip|short/, business: /business|office use/ }),
  },
  // Apartments
  {
    key: "bhk", label: "Configuration", kind: "choice", when: (a) => type(a) === "apartment", prompt: () => "How many bedrooms does it have?",
    options: () => ["1", "2", "3", "4", "5+"].map((n) => ({ value: `${n} BHK`, label: `${n} BHK` })),
    parse: (raw) => { const m = str(raw).match(/([1-9])(\.5)?\s*\+?/); return m ? { ok: true, value: `${m[1]}${m[2] ?? ""}${Number(m[1]) >= 5 ? "+" : ""} BHK`, display: `${m[1]}${m[2] ?? ""}${Number(m[1]) >= 5 ? "+" : ""} BHK` } : { ok: false, error: "Tell me the number of bedrooms, for example 3 BHK." }; },
  },
  optionalText("tower", "Tower or phase", "Which tower or phase is it in?", (a) => type(a) === "apartment", "Tower B, Phase 2"),
  optionalText("floor", "Floor", "Which floor is it on?", (a) => type(a) === "apartment", "12 of 24"),
  optionalText("possession", "Promised possession", "When has possession been promised?", (a) => !isLand(a) && isBuilding(a), "December 2027"),
  yesNo("parking", "Parking", "Is parking included in the price?", (a) => type(a) === "apartment", [{ value: "extra", label: "Charged extra" }]),
  optionalText("rera", "RERA number", "Do you have the RERA registration number?", (a) => !["agricultural_land"].includes(type(a) ?? "") && status(a) !== "resale", "From the brochure or the seller"),
  // Land
  optionalText("survey", "Survey number", "What is the survey, khasra or plot number?", isLand),
  {
    key: "land_class", label: "Land classification", kind: "choice", when: isLand, prompt: () => "How is the land classified in the records?",
    options: () => [{ value: "residential", label: "Residential or converted" }, { value: "agricultural", label: "Agricultural" }, { value: "commercial", label: "Commercial" }, { value: "unknown", label: "Not sure" }],
    parse: choice(() => [{ value: "residential", label: "Residential or converted" }, { value: "agricultural", label: "Agricultural" }, { value: "commercial", label: "Commercial" }, { value: "unknown", label: "Not sure" }], { residential: /residential|converted|\bna\b/, unknown: /not sure|don'?t know|pata/ }),
  },
  yesNo("layout_approval", "Layout approved", "Is the layout approved by the local authority?", (a) => type(a) === "residential_plot"),
  yesNo("road_access", "Road access", "Does the land have direct road access?", isLand),
  optionalText("authority", "Development authority", "Which development authority covers this area?", isLand, "HMDA, BDA, NOIDA"),
  // Commercial
  {
    key: "current_rent", label: "Current rent", kind: "text", optional: true, when: isCommercial, prompt: () => "What monthly rent does it earn now?", placeholder: "1.2 lakh",
    parse: (raw) => { const n = parseAmount(str(raw)); return n ? { ok: true, value: n, display: `${formatINR(n)} a month` } : { ok: false, error: "Enter the monthly rent, for example 1.2 lakh." }; },
  },
  optionalText("lease", "Lease left", "How long is left on the lease?", isCommercial, "3 years, 1 year lock-in"),
  yesNo("tenant", "Tenant in place", "Is there a tenant in place?", isCommercial),
  optionalText("maintenance", "Maintenance charges", "What are the monthly maintenance charges?", isCommercial, "₹12 per sq ft"),
  // Resale
  optionalText("age", "Property age", "How old is the property?", (a) => status(a) === "resale" && !isLand(a), "8 years"),
  optionalText("ownership", "Ownership", "Who owns it now, and how did they get it?", (a) => status(a) === "resale", "Single owner, bought from the builder"),
  yesNo("loan", "Existing loan", "Is there a loan on the property?", (a) => status(a) === "resale"),
  yesNo("oc", "Occupancy certificate", "Is the occupancy certificate available?", (a) => !isLand(a) && (status(a) === "resale" || status(a) === "ready")),
  {
    key: "documents", label: "Documents", kind: "upload", optional: true, prompt: () => "Do you have a brochure, quotation or cost sheet?",
    help: () => "PDF, JPG or PNG, up to 10 MB each. We'll show you what we read so you can check it. This step is optional.",
    parse: (raw) => ({ ok: true, value: raw, display: str(raw) || "Documents added" }),
  },
];

export const SKIPPED = "__skipped";
export const isSkipped = (x?: Answer) => x?.value === SKIPPED;

export const activeQuestions = (a: Answers) => QUESTIONS.filter((q) => !q.when || q.when(a));
export const nextQuestion = (a: Answers) => activeQuestions(a).find((q) => !(q.key in a)) ?? null;
export function progress(a: Answers) {
  const act = activeQuestions(a), done = act.filter((q) => q.key in a).length;
  // Early on, few follow-ups are known. Assume a typical length so progress never jumps backwards.
  const total = "type" in a && "status" in a ? act.length : Math.max(act.length, 18);
  return { done, total, pct: Math.round((done / total) * 100) };
}

export function parseAnswer(q: Question, raw: unknown, a: Answers): Parsed {
  if (q.optional && (raw === SKIPPED || (typeof raw === "string" && SKIP.test(raw.trim())))) return { ok: true, value: SKIPPED, display: "Skipped" };
  return q.parse(raw, a);
}

/** Answers that no longer apply after an edit, for example BHK once an apartment becomes a plot. */
export const staleKeys = (a: Answers) => { const keep = new Set(activeQuestions(a).map((q) => q.key)); return Object.keys(a).filter((k) => !keep.has(k)); };

export function toPropertyInput(a: Answers): PropertyInput | { missing: string } {
  const next = nextQuestion(a);
  if (next) return { missing: next.label };
  const dev = v<{ kind: PropertyInput["developerKind"]; name?: string }>(a, "developer")!;
  const size = v<SizeValue>(a, "size")!, price = v<PriceValue>(a, "price")!;
  const factor = isSkipped(a.unit_factor) ? null : v<number>(a, "unit_factor");
  const sqft = toSqft(size.value, size.unit, factor);
  const land = isLand(a);
  const basis: AreaBasis = land ? "plot" : v<AreaBasis>(a, "area_basis")!;
  const carpet = basis === "carpet" ? sqft : a.carpet_area && !isSkipped(a.carpet_area) ? v<number>(a, "carpet_area")! : null;
  const isRate = price.kind === "rate" || (price.kind === "ambiguous" && v(a, "price_basis") === "rate");
  const rate = price.kind === "rate" ? price.ratePerSqft! : price.amount!;
  const totalPrice = isRate ? (sqft ? Math.round(rate * sqft) : null) : price.amount!;
  const skip = new Set(["project", "developer", "location", "price", "price_basis", "inclusions", "type", "size", "unit_factor", "area_basis", "carpet_area", "status", "purpose", "documents"]);
  return {
    projectName: v<string>(a, "project")!, developerName: dev.name ?? null, developerKind: dev.kind, location: v<LocationValue>(a, "location")!,
    totalPrice, quotedAs: isRate ? `${formatINR(rate)} per sq ft` : formatShort(price.amount!), inclusions: v<PriceInclusions>(a, "inclusions")!,
    type: type(a)!, area: { display: a.size.display, sqft, basis }, carpetSqft: carpet, status: status(a)!, objective: v<Objective>(a, "purpose")!,
    details: activeQuestions(a).filter((q) => !skip.has(q.key) && a[q.key] && !isSkipped(a[q.key])).map((q) => ({ key: q.key, label: q.label, value: a[q.key].display })),
  };
}

const CITY_STATE: Record<string, string> = {
  noida: "Uttar Pradesh", "greater noida": "Uttar Pradesh", ghaziabad: "Uttar Pradesh", lucknow: "Uttar Pradesh", bengaluru: "Karnataka", bangalore: "Karnataka", mysuru: "Karnataka",
  hyderabad: "Telangana", mumbai: "Maharashtra", pune: "Maharashtra", thane: "Maharashtra", nagpur: "Maharashtra", gurugram: "Haryana", gurgaon: "Haryana", faridabad: "Haryana",
  chennai: "Tamil Nadu", coimbatore: "Tamil Nadu", kolkata: "West Bengal", ahmedabad: "Gujarat", surat: "Gujarat", jaipur: "Rajasthan", kochi: "Kerala", chandigarh: "Chandigarh", delhi: "Delhi", indore: "Madhya Pradesh", bhopal: "Madhya Pradesh",
};
export type Hints = Partial<{ price: string; type: string; size: string; bhk: string; status: string; location: { state: string; city: string } }>;

/** Picks up details people volunteer early ("3 BHK in Noida for 1.8 crore") so they can be offered back as one-tap answers. */
export function extractHints(raw: string): Hints {
  const h: Hints = {}, t = raw.toLowerCase();
  const price = t.match(/(?:₹|rs\.?)?\s*\d[\d,.]*\s*(?:crores?|cr|lakhs?|lacs?)\b/); if (price) h.price = price[0].trim();
  const bhk = t.match(/([1-9](?:\.5)?)\s*bhk/); if (bhk) { h.bhk = `${bhk[1]} BHK`; h.type = "apartment"; }
  if (/\bvilla\b/.test(t)) h.type = "villa"; else if (/\bplot\b/.test(t)) h.type = "residential_plot"; else if (/\b(flat|apartment)\b/.test(t)) h.type = "apartment";
  const size = t.match(/\d[\d,.]*\s*(?:sq\.?\s*(?:ft|feet|yards?|yd|m)|sqft|gaj|acres?|cents?|gunthas?)/); if (size) h.size = size[0];
  if (/\bresale\b/.test(t)) h.status = "resale"; else if (/under.?construction/.test(t)) h.status = "under_construction"; else if (/ready to move/.test(t)) h.status = "ready";
  const city = Object.keys(CITY_STATE).sort((x, y) => y.length - x.length).find((c) => new RegExp(`\\b${c}\\b`).test(t));
  if (city) h.location = { state: CITY_STATE[city], city: city.replace(/\b\w/g, (m) => m.toUpperCase()) };
  return h;
}

export const WELCOME = "Hi! I'm your PropertyDNA assistant. I'll help you understand the property you're considering, identify potential risks and evaluate the offered price.\n\nLet's start with a few details.";
