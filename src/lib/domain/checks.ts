/** The catalogue of things a report looks for. Coverage, the legal checklist and the sequence strip are all built from it. */
import type { Category, PropertyStatus, PropertyType } from "./types";

export interface Check { key: string; category: Category; label: string; applies(t: PropertyType, s: PropertyStatus): boolean; professional?: boolean }

const all = () => true;
const LAND: PropertyType[] = ["residential_plot", "agricultural_land"];
const COMMERCIAL: PropertyType[] = ["commercial_office", "retail_shop", "industrial"];
const land = (t: PropertyType) => LAND.includes(t);
const built = (t: PropertyType) => !land(t);
const rera = (t: PropertyType, s: PropertyStatus) => t !== "agricultural_land" && s !== "resale";
const building = (_: PropertyType, s: PropertyStatus) => s === "pre_launch" || s === "under_construction";
const developer = (t: PropertyType, s: PropertyStatus) => t !== "agricultural_land" && s !== "resale";

export const CHECKS: Check[] = [
  { key: "entity_identity", category: "developer", label: "Legal entity identified", applies: developer },
  { key: "company_registration", category: "developer", label: "Company registration", applies: developer },
  { key: "delivery_record", category: "developer", label: "Past project delivery", applies: developer },
  { key: "regulatory_action", category: "developer", label: "Regulatory action", applies: developer },
  { key: "consumer_complaints", category: "developer", label: "Consumer complaints", applies: developer },
  { key: "insolvency", category: "developer", label: "Insolvency records", applies: developer },
  { key: "rera_registration", category: "legal", label: "RERA registration", applies: rera },
  { key: "rera_possession_date", category: "legal", label: "Registered possession date and extensions", applies: (t, s) => rera(t, s) && building(t, s) },
  { key: "project_approvals", category: "legal", label: "Building plan and project approvals", applies: built },
  { key: "layout_approval", category: "legal", label: "Layout approval", applies: land },
  { key: "land_classification", category: "legal", label: "Land classification", applies: (t) => land(t) || t === "industrial" || t === "villa" || t === "independent_house" },
  { key: "occupancy_certificate", category: "legal", label: "Occupancy certificate", applies: (t) => built(t) },
  { key: "completion_certificate", category: "legal", label: "Completion certificate", applies: (t) => built(t) },
  { key: "environmental_clearance", category: "legal", label: "Environmental clearance", applies: (t, s) => building(t, s) || t === "industrial" },
  { key: "encumbrance", category: "legal", label: "Encumbrance documents", applies: all, professional: true },
  { key: "litigation", category: "legal", label: "Litigation records", applies: all },
  { key: "title_documents", category: "legal", label: "Land title documents", applies: all, professional: true },
  { key: "comparable_asking", category: "price", label: "Comparable asking prices", applies: all },
  { key: "registered_sales", category: "price", label: "Registered sale prices", applies: all },
  { key: "road_access", category: "location", label: "Road connectivity", applies: all },
  { key: "public_transport", category: "location", label: "Metro, rail and airport access", applies: all },
  { key: "social_infrastructure", category: "location", label: "Schools, hospitals and shops", applies: (t) => t !== "agricultural_land" && t !== "industrial" },
  { key: "employment", category: "location", label: "Employment hubs", applies: (t) => t !== "agricultural_land" },
  { key: "water", category: "location", label: "Water availability", applies: all },
  { key: "flood", category: "location", label: "Flood exposure", applies: all },
  { key: "air_noise", category: "location", label: "Air quality and noise", applies: (t) => t !== "agricultural_land" },
  { key: "nuisance", category: "location", label: "Waste sites and industry nearby", applies: all },
  { key: "planned_infrastructure", category: "location", label: "Planned infrastructure", applies: all },
  { key: "construction_progress", category: "construction", label: "Construction progress", applies: building },
  { key: "delivery_timeline", category: "construction", label: "Delivery against promised date", applies: (t, s) => built(t) && s !== "resale" },
  { key: "build_condition", category: "construction", label: "Building condition and quality", applies: (t, s) => built(t) && !building(t, s) },
  { key: "site_development", category: "construction", label: "Roads, drains and power on site", applies: land },
  { key: "rent_evidence", category: "investment", label: "Rent evidence", applies: (t) => !land(t) },
  { key: "appreciation_history", category: "investment", label: "Past price movement", applies: all },
  { key: "resale_demand", category: "liquidity", label: "Resale activity", applies: all },
  { key: "rental_demand", category: "liquidity", label: "Rental demand", applies: (t) => !land(t) || COMMERCIAL.includes(t) },
  { key: "supply_pipeline", category: "liquidity", label: "Competing supply", applies: all },
];

export const checksFor = (t: PropertyType, s: PropertyStatus) => CHECKS.filter((c) => c.applies(t, s));
export const checkByKey = (key: string) => CHECKS.find((c) => c.key === key);
