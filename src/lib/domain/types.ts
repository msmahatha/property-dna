export const PROPERTY_TYPES = {
  apartment: "Apartment", independent_house: "Independent house", villa: "Villa", residential_plot: "Residential plot",
  commercial_office: "Commercial office", retail_shop: "Retail shop", agricultural_land: "Agricultural land",
  industrial: "Industrial property", other: "Other",
} as const;
export type PropertyType = keyof typeof PROPERTY_TYPES;

export const PROPERTY_STATUSES = {
  pre_launch: "Pre-launch", under_construction: "Under construction", ready: "Ready to move", resale: "Resale",
  vacant_land: "Vacant land", unknown: "Unknown",
} as const;
export type PropertyStatus = keyof typeof PROPERTY_STATUSES;

export const OBJECTIVES = {
  personal: "Personal use", rental: "Rental income", long_term: "Long-term investment", short_term: "Short-term resale",
  business: "Business use", other: "Other",
} as const;
export type Objective = keyof typeof OBJECTIVES;

export const AREA_BASES = {
  carpet: "Carpet area", built_up: "Built-up area", super_built_up: "Super built-up area", plot: "Plot area", unknown: "Unknown",
} as const;
export type AreaBasis = keyof typeof AREA_BASES;

export const PRICE_INCLUSIONS = {
  base_only: "Base price only", with_gst_charges: "Includes GST and builder charges",
  all_in: "Includes everything, stamp duty too", unknown: "Not sure",
} as const;
export type PriceInclusions = keyof typeof PRICE_INCLUSIONS;

export type BuyerCategory = "standard" | "woman" | "joint";

export interface PropertyInput {
  projectName: string;
  developerName: string | null;
  developerKind: "named" | "unknown" | "individual" | "na";
  location: { state: string; city: string; locality: string; sector?: string; pin?: string };
  totalPrice: number | null;
  quotedAs: string;
  inclusions: PriceInclusions;
  type: PropertyType;
  area: { display: string; sqft: number | null; basis: AreaBasis };
  carpetSqft: number | null;
  status: PropertyStatus;
  objective: Objective;
  details: { key: string; label: string; value: string }[];
}

export const CATEGORIES = {
  developer: "Developer credibility", legal: "Legal and regulatory", price: "Price competitiveness", location: "Location quality",
  construction: "Construction and delivery", investment: "Investment potential", liquidity: "Rental and resale liquidity",
} as const;
export type Category = keyof typeof CATEGORIES;

export const VERIFICATION = {
  verified: "Verified", partially_verified: "Partially verified", user_provided: "User provided", unverified: "Unverified",
  conflicting: "Conflicting information", unavailable: "Information unavailable", not_applicable: "Not applicable",
} as const;
export type Verification = keyof typeof VERIFICATION;

export const SEVERITIES = { critical: "Critical", high: "High", medium: "Medium", low: "Low", informational: "Informational" } as const;
export type Severity = keyof typeof SEVERITIES;
export type Polarity = "positive" | "neutral" | "concern";
export type ClaimType = "record" | "allegation" | "confirmed_order" | "calculation" | "statement";
export type Confidence = "high" | "medium" | "low";

export interface FindingMetrics {
  monthlyRent?: number;
  historicalAppreciationPct?: number;
  infrastructureStage?: "proposed" | "approved" | "under_construction" | "operational";
  financialImpactInr?: number;
  financialImpactNote?: string;
  distanceKm?: number;
}

export interface Finding {
  id: string;
  propertyId: string;
  category: Category;
  checkKey: string;
  title: string;
  description: string;
  polarity: Polarity;
  claimType: ClaimType;
  sourceName: string;
  sourceUrl: string | null;
  documentId: string | null;
  retrievedAt: string;
  evidence: string;
  confidence: Confidence;
  status: Verification;
  severity: Severity;
  recommendedAction: string;
  metrics: FindingMetrics;
}

export interface Comparable {
  id: string;
  kind: "asking" | "registered";
  label: string;
  areaBasis: Exclude<AreaBasis, "unknown">;
  areaSqft: number;
  ratePerSqft: number;
  observedOn: string;
  sourceName: string;
  sourceUrl: string | null;
}

export const SCENARIOS = { downside: "Downside", conservative: "Conservative", moderate: "Moderate", optimistic: "Optimistic" } as const;
export type ScenarioKey = keyof typeof SCENARIOS;

/** Inputs an analyst (or the demo data set) supplies for calculations. Every one is shown in the report. */
export interface Assumptions {
  monthlyMaintenance?: number;
  annualPropertyTax?: number;
  vacancyPct?: number;
  parkingCharge?: number;
  clubhouseCharge?: number;
  maintenanceDeposit?: number;
  otherCharges?: { label: string; amount: number }[];
  growth?: Partial<Record<ScenarioKey, number>>;
  isRural?: boolean;
}

export type Weights = Record<Category, number>;
