import Link from "next/link";
import { formatINR } from "@/lib/domain/money";
import { q } from "@/lib/db";
import { Button } from "./ui/button";
/** The free assessment and the paid report side by side. The paid one sits on the dark stage. */
export async function Pricing() {
  const plans = await q("select code, name, amount_inr, features from pricing_plans where active order by amount_inr");
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.45fr]">
      {plans.map((p) => { const paid = p.amount_inr > 0, f = p.features as string[]; return (
        <div key={p.code} className={paid ? "stage panel-lift p-7 sm:p-10" : "panel-lift rounded-lg border border-[#DDE5EE] bg-white p-7 sm:rounded-xl sm:p-10"}>
          <div className="flex items-start justify-between gap-6"><h3 className="max-w-[14ch] font-serif text-[1.7rem] font-normal">{p.name}</h3><p className={`text-6xl figure leading-[0.85]  ${paid ? "text-white sm:text-8xl" : "text-navy sm:text-7xl"}`}>{formatINR(p.amount_inr)}</p></div>
          <p className="mt-3 text-muted">{paid ? "One payment for one property. No subscription." : "No sign-in needed to start."}</p>
          <ul className={`mt-7 border-t border-line ${paid ? "sm:grid sm:grid-cols-2 sm:gap-x-10" : ""}`}>{f.map((x) => <li key={x} className="border-b border-line py-2.5">{x}</li>)}</ul>
          <Button asChild size="lg" variant={paid ? "mint" : "secondary"} className="mt-8"><Link href="/analyse">{paid ? "Start with the free assessment" : "Start free assessment"}</Link></Button>
          {paid && <p className="mt-4 max-w-[52ch] text-muted">We offer this only when we have enough evidence about your property. If we don&apos;t, we say so and you pay nothing.</p>}
        </div>); })}
    </div>
  );
}
