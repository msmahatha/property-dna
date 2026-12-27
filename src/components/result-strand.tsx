import { CATEGORIES, type Category } from "@/lib/domain/types";
import { Strand, type Rung } from "./strand";
import type { CheckItem } from "./coverage-list";

/** One bar for each check, in its result's colour. Each category takes an equal share, so the bars line up with a row of category columns. */
export function ResultStrand({ items, ...rest }: { items: CheckItem[] } & Omit<React.ComponentProps<typeof Strand>, "rungs" | "at">) {
  const cats = (Object.keys(CATEGORIES) as Category[]).filter((c) => items.some((i) => i.category === c)), rungs: Rung[] = [], at: number[] = [];
  cats.forEach((c, n) => { const list = items.filter((i) => i.category === c); list.forEach((i, k) => { rungs.push(i.covered ? i.tone : null); at.push((n + (k + 0.5) / list.length) / cats.length); }); });
  return <Strand rungs={rungs} at={at} {...rest} />;
}
