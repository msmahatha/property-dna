import { CATEGORIES, type Category } from "@/lib/domain/types";
import type { Tone } from "@/lib/domain/report";
import { ToneLabel } from "./tone";

export interface CheckItem { label: string; tone: Tone; covered: boolean; category: Category }
const WORD: Record<Tone, string> = { critical: "Documented concern", attention: "Needs attention", good: "No concern in the records", unknown: "Nothing found yet" };

/** What was found on each topic, in words. Each row leads to that part of the report. */
export function CoverageList({ items, premium }: { items: CheckItem[]; premium: number | null }) {
  const href = (c: Category) => `#${c === "price" ? "financial" : c === "liquidity" ? "investment" : c}`;
  return (
    <ul className="divide-y divide-line lg:flex lg:divide-y-0">{(Object.keys(CATEGORIES) as Category[]).map((c) => {
      const all = items.filter((i) => i.category === c), found = all.filter((i) => i.covered); if (!all.length) return null;
      // Finding price records says nothing about the price itself, so judge that on the comparison.
      const high = c === "price" && premium !== null && premium > 5;
      const tone: Tone = high ? "attention" : (["critical", "attention", "good"] as Tone[]).find((t) => found.some((i) => i.tone === t)) ?? "unknown";
      return <li key={c} className="lg:min-w-0 lg:flex-1"><a href={href(c)} className="flex h-full flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3 hover:[&_.name]:underline lg:flex-col lg:flex-nowrap lg:items-start lg:justify-start lg:pr-4"><span className="lg:min-h-[4.4rem]"><span className="name block text-balance underline-offset-4 font-semibold leading-snug">{CATEGORIES[c]}</span><span className="text-sm text-muted">{found.length} of {all.length} found</span></span><ToneLabel tone={tone} className="text-[0.95rem] leading-snug">{high ? `${premium.toFixed(1)}% above similar homes` : WORD[tone]}</ToneLabel></a></li>;
    })}</ul>
  );
}
