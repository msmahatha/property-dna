/**
 * Stamp duty, registration and GST rules.
 *
 * Add a new entry with `from` set to the notification date; never edit a past one, so old reports stay reproducible.
 * Rates were collected from published guides on `checkedOn` and need confirming against the state's own
 * registration portal before launch. States with no entry deliberately return nothing: the buyer enters the rate.
 */
import type { BuyerCategory } from "./types";

export interface DutyInput { value: number; city: string; buyer: BuyerCategory; rural: boolean }
export interface DutyLine { key: "stamp_duty" | "registration"; label: string; amount: number; basis: string }
interface DutyRule { state: string; from: string; to?: string; checkedOn: string; source: string; sourceUrl: string; note: string; calc(i: DutyInput): DutyLine[] }

const pct = (v: number, p: number) => Math.round((v * p) / 100);
const line = (key: DutyLine["key"], label: string, value: number, p: number, basis: string): DutyLine => ({ key, label, amount: pct(value, p), basis });

export const DUTY_RULES: DutyRule[] = [
  {
    state: "Uttar Pradesh", from: "2025-07-22", checkedOn: "2026-12-27",
    source: "Published UP stamp duty guide", sourceUrl: "https://homefirstindia.com/blog/article/stamp-duty-and-registration-charges-uttar-pradesh/",
    note: "The 1% concession for a sole woman buyer applies to properties valued up to ₹1 crore.",
    calc: ({ value, buyer }) => {
      const rate = buyer === "woman" && value <= 1e7 ? 6 : 7;
      return [line("stamp_duty", "Stamp duty", value, rate, `${rate}% of value`), line("registration", "Registration fee", value, 1, "1% of value")];
    },
  },
  {
    state: "Karnataka", from: "2025-08-31", checkedOn: "2026-12-27",
    source: "Published Karnataka stamp duty guide", sourceUrl: "https://www.squareyards.com/blog/stamp-duty-and-registration-charges-in-karnataka",
    note: "Registration fee rose from 1% to 2% on 31 August 2025. Cess is 10% of the duty; surcharge is 2% of the duty in urban areas and 3% in rural areas.",
    calc: ({ value, rural }) => {
      const base = value <= 2e6 ? 2 : value <= 4.5e6 ? 3 : 5;
      const eff = Math.round(base * (1 + 0.1 + (rural ? 0.03 : 0.02)) * 1000) / 1000;
      return [
        line("stamp_duty", "Stamp duty with cess and surcharge", value, eff, `${base}% duty plus cess and surcharge, ${eff}% in all`),
        line("registration", "Registration fee", value, 2, "2% of value"),
      ];
    },
  },
  {
    state: "Telangana", from: "2021-07-22", checkedOn: "2026-12-27",
    source: "Published Telangana stamp duty guide", sourceUrl: "https://realtyhunting.com/stamp-duty-in-telangana",
    note: "Sources disagree: some still quote the older 6% total. This uses the higher 7.5% total. Confirm it with the sub-registrar.",
    calc: ({ value, rural }) => rural
      ? [line("stamp_duty", "Stamp duty", value, 5.5, "5.5% of value"), line("registration", "Registration fee", value, 2, "2% of value in gram panchayat areas")]
      : [line("stamp_duty", "Stamp duty and transfer duty", value, 7, "5.5% stamp duty plus 1.5% transfer duty"), line("registration", "Registration fee", value, 0.5, "0.5% of value")],
  },
  {
    state: "Maharashtra", from: "2022-04-01", checkedOn: "2026-12-27",
    source: "Published Maharashtra stamp duty guide", sourceUrl: "https://homefirstindia.com/blog/article/stamp-duty-registration-charges-maharashtra",
    note: "Rates differ by municipal limits. Areas outside Mumbai, Pune, Thane and Nagpur are calculated at the 7% urban rate and may be lower.",
    calc: ({ value, city, buyer, rural }) => {
      const base = rural ? 4 : /mumbai/i.test(city) && !/navi/i.test(city) ? 6 : 7;
      const rate = buyer === "woman" ? base - 1 : base;
      return [
        line("stamp_duty", "Stamp duty with local cess", value, rate, `${rate}% of value`),
        { key: "registration", label: "Registration fee", amount: Math.min(pct(value, 1), 30000), basis: "1% of value, capped at ₹30,000" },
      ];
    },
  },
];

export function findDutyRule(state: string, on: string): DutyRule | null {
  return DUTY_RULES.find((r) => r.state === state && r.from <= on && (!r.to || on <= r.to)) ?? null;
}

export const GST_RULE = {
  from: "2019-04-01", checkedOn: "2026-12-27",
  source: "Published GST guide for flat purchases", sourceUrl: "https://razorpay.com/learn/gst-on-flat-purchase/",
};
const METRO = /mumbai|thane|delhi|noida|ghaziabad|gurgaon|gurugram|faridabad|bengaluru|bangalore|chennai|hyderabad|kolkata/i;

export function gstRate(i: { type: string; status: string; price: number; carpetSqft: number | null; city: string }): { rate: number; basis: string } {
  if (["residential_plot", "agricultural_land"].includes(i.type) || i.status === "vacant_land") return { rate: 0, basis: "No GST on the sale of land. Development charges billed separately can attract GST." };
  if (!["pre_launch", "under_construction"].includes(i.status)) return { rate: 0, basis: "No GST on a resale or on a unit sold after its completion or occupancy certificate." };
  if (["commercial_office", "retail_shop", "industrial"].includes(i.type)) return { rate: 12, basis: "12% on under-construction commercial space outside a residential project." };
  const cap = METRO.test(i.city) ? 645.8 : 968.8; // 60 and 90 sq m
  if (i.price <= 4_500_000 && i.carpetSqft !== null && i.carpetSqft <= cap) return { rate: 1, basis: "1% affordable housing rate: up to ₹45 lakh and within the carpet area limit." };
  return { rate: 5, basis: "5% on an under-construction home, without input tax credit." };
}
