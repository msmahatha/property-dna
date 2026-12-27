import { q } from "../db";
import { DEMO } from "../demo/fixtures";
import { isDemo } from "../env";
export interface Voice { title: string | null; body: string; by: string }
export interface Voices { kind: "reviews" | "samples" | "examples"; items: Voice[] }
/** Stand-ins that show how the column will look. The people are made up, every card says so, and they exist only in demo mode. */
const SAMPLES: [string, string, string][] = [
  ["Asha R.", "Noida", "The brochure said June. The registered date was the next March. I asked for it in writing before paying the token."],
  ["Vikram S.", "Bengaluru", "I liked that it told me what it couldn't find. That list became my questions for the builder."],
  ["Lakshmi N.", "Hyderabad", "We nearly paid for a plot outside the approved layout. Now we're waiting for the revised plan."],
  ["Imran K.", "Lucknow", "The total with stamp duty and parking was far more than the quote. Better to know that on day one."],
  ["Meenal D.", "Pune", "It explained carpet area in plain words. I finally compared two flats fairly."],
  ["Harpreet G.", "Gurugram", "My father read the report himself. The questions to ask the seller were the best part."],
  ["Joseph T.", "Kochi", "I went to my lawyer with a clear list of papers to check, not a vague worry."],
  ["Ananya B.", "Kolkata", "The chat took me through it step by step, and I could skip what I didn't know."],
];
/** What scrolls beside the chat. Real reviews once three are verified, approved and allowed. Before that, labelled samples in demo mode, and on a live site findings from the fictional properties. */
export async function voices(): Promise<Voices> {
  const rows = await q("select display_name, city, property_category, body from testimonials where status = 'approved' and purchase_verified and consent_to_publish order by created_at desc limit 12");
  if (rows.length >= 3) return { kind: "reviews", items: rows.map((r) => ({ title: null, body: r.body, by: `${r.display_name}, ${r.city}. Verified purchase.` })) };
  if (isDemo()) return { kind: "samples", items: SAMPLES.map(([name, city, body]) => ({ title: null, body, by: `${name}, ${city}` })) };
  const worst = ["critical", "high", "medium"], pick = DEMO.map((d) => d.findings.filter((f) => f.polarity === "concern" && worst.includes(f.severity)).sort((a, b) => worst.indexOf(a.severity) - worst.indexOf(b.severity)).slice(0, 4).map((f) => ({ title: f.title, body: f.description, by: `${d.raw.type === "residential_plot" ? "Plot" : "Flat"} in ${(d.raw.location as { city: string }).city}, fictional sample` })));
  // Taken in turn, so the same property doesn't come up twice running.
  return { kind: "examples", items: [0, 1, 2, 3].flatMap((n) => pick.map((p) => p[n]).filter(Boolean)) };
}
