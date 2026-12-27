import { ActionForm } from "@/components/admin/form";
import { Field, In, Sel, Title } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { DEFAULT_WEIGHTS, RULES } from "@/lib/domain/scoring";
import { CATEGORIES, OBJECTIVES, PROPERTY_TYPES, type Category } from "@/lib/domain/types";
import { savePrice, saveWeights } from "../actions";
const NAMES: Record<string, string> = { default: "Everything else", ...Object.fromEntries(Object.entries(PROPERTY_TYPES).map(([k, l]) => [`type:${k}`, `Type: ${l}`])), ...Object.fromEntries(Object.entries(OBJECTIVES).map(([k, l]) => [`objective:${k}`, `Purpose: ${l}`])) };
export default async function Page() {
  await requireAdmin(); const plans = await q("select * from pricing_plans where code = 'complete'"), rows = await q("select scheme, category, weight from score_categories"), schemes = [...new Set(rows.map((r) => r.scheme as string))].sort((a, b) => (a === "default" ? -1 : b === "default" ? 1 : a.localeCompare(b)));
  const cats = Object.keys(CATEGORIES) as Category[], unused = Object.entries(NAMES).filter(([k]) => !schemes.includes(k));
  const weights = (get: (c: Category) => number) => cats.map((c) => <Field key={c} label={CATEGORIES[c]}><In name={c} type="number" min={0} max={100} defaultValue={get(c)} /></Field>);
  return <><Title>Pricing and scoring</Title>{plans.map((p) => <section key={p.id} className="panel p-5"><h2 className="mb-4 text-lg">{p.name}</h2><ActionForm action={savePrice} hidden={{ plan_id: p.id }} className="flex flex-wrap items-end gap-4"><Field label="Price (₹)"><In name="amount" type="number" min={1} defaultValue={p.amount_inr} /></Field><label className="flex items-center gap-2 py-2 font-semibold"><input type="checkbox" name="active" defaultChecked={p.active} className="h-5 w-5 accent-blue" />On sale</label><Button>Save price</Button></ActionForm></section>)}
    <h2 className="mb-1 mt-10 text-xl">Score weights</h2><p className="mb-4 max-w-[70ch] text-muted">Each set must add up to 100. Property type is used first, then purpose, then the default. The scoring rules are fixed in code: categories start at {RULES.base}, and a verified critical concern caps the total at {RULES.criticalCap}.</p>
    <div className="space-y-4">{schemes.map((s) => <section key={s} className="panel p-5"><h3 className="mb-3">{NAMES[s] ?? s}</h3><ActionForm action={saveWeights} hidden={{ scheme: s }}><div className="grid gap-3 sm:grid-cols-4 xl:grid-cols-7">{weights((c) => rows.find((r) => r.scheme === s && r.category === c)?.weight ?? 0)}</div><Button size="sm" className="mt-4">Save weights</Button></ActionForm></section>)}
      <section className="panel p-5"><h3 className="mb-3">Add a set</h3><ActionForm action={saveWeights}><div className="mb-3 max-w-xs"><Field label="Applies to"><Sel name="scheme" options={unused} /></Field></div><div className="grid gap-3 sm:grid-cols-4 xl:grid-cols-7">{weights((c) => DEFAULT_WEIGHTS[c])}</div><Button size="sm" variant="secondary" className="mt-4">Add set</Button></ActionForm></section></div></>;
}
