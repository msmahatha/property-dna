import type { Metadata } from "next";
import { q } from "@/lib/db";
import Link from "next/link";
import Image from "next/image";
import tower from "@/images/tower.webp";
import { Button } from "@/components/ui/button";
export const metadata: Metadata = { title: "How it works" };

const STEPS = [
  ["You tell us about the property", "A chat asks for the project, the price and a few details that depend on the type of property. You can edit any answer. You can also add a brochure or cost sheet, and we show you what we read before we use it."],
  ["We look for evidence", "Each report works through a fixed list of checks covering the developer, legal records, price, location, construction and investment. Some sources can be read automatically. Many government portals can't, so an analyst looks those up. You see which is which."],
  ["You get a free preliminary assessment", "It shows how much we could evidence and which areas need attention. If we know of a serious legal or safety concern, you see it here, free."],
  ["You decide whether to unlock the full report", "We offer the paid report only when at least half the checks have evidence, including legal records and three comparable prices. If they don't, we say so and don't charge you."],
];
const RISKS = [
  ["Overpriced properties", "“Best price in the area”", "We compare your rate with others measured on the same kind of area. We never compare carpet area with a larger, loaded area."],
  ["Developer delivery delays", "“Possession on time”", "We compare the dates the developer registered with the dates homes were handed over."],
  ["Legal and regulatory concerns", "“All approvals in place”", "We look for the registration, plan sanction, certificates and court records, and tell you which ones we couldn't find."],
  ["Hidden charges", "“All-inclusive”", "We add up stamp duty, registration, GST, parking, deposits and club fees to show what you'd pay in all."],
  ["Poor investment potential", "“High returns”", "We work out rental yield after vacancy and running costs, and show what happens if prices fall."],
  ["Misleading infrastructure promises", "“Metro coming soon”", "We label each project as proposed, approved, under construction or open."],
];
const CASES = [
  ["Two-bedroom flat, buying to live in", "The brochure and the RERA page gave different possession dates.", "The buyer could ask for the registered date and a delay clause before paying the token amount."],
  ["Residential plot, buying to hold", "The approved layout ended before the plot on offer.", "The buyer could wait for a revised approval, or walk away before any money changed hands."],
  ["Resale flat, buying to rent out", "The rent looked good until maintenance and vacancy were counted.", "The buyer could compare net yields, not headline rent."],
];

export default async function Page() {
  const testimonials = await q("select display_name, city, property_category, body, financial_benefit, benefit_evidence from testimonials where status = 'approved' and purchase_verified and consent_to_publish order by created_at desc limit 6");
  return (
    <>
    <div className="wrap grid gap-x-16 pb-16 pt-12 sm:pt-20 lg:grid-cols-[1fr_340px]">
      <div><h1 className="max-w-[12ch] text-5xl leading-[0.95] sm:text-8xl">How PropertyDNA works</h1>
        <ol className="mt-14 border-t-2 border-navy sm:mt-20">{STEPS.map(([t, d], n) => <li key={t} className="rise grid gap-x-8 gap-y-2 border-b border-line py-8 sm:grid-cols-[3rem_1fr_1.35fr] sm:py-10"><span aria-hidden className="text-4xl figure leading-none  text-green">{n + 1}</span><h2 className="max-w-[16ch] text-2xl sm:text-3xl">{t}</h2><p className="max-w-[52ch] text-lg text-muted">{d}</p></li>)}</ol>
        <div className="mt-10 flex flex-wrap gap-3"><Button asChild size="lg"><Link href="/analyse">Analyse my property</Link></Button><Button asChild size="lg" variant="secondary"><Link href="/sample-report">View sample report</Link></Button></div></div>
      <div className="sticky top-28 hidden aspect-[3/4] self-start overflow-hidden rounded-lg lg:block"><Image src={tower} alt="Computer-made picture of an apartment tower" fill priority placeholder="blur" sizes="340px" className="object-cover object-[50%_50%]" /></div>
    </div>
    <div className="edge"><div className="rise stage grid gap-x-16 gap-y-12 px-6 py-12 sm:px-12 sm:py-16 md:grid-cols-2"><section><h2 className="text-3xl sm:text-4xl">How the score is worked out</h2><p className="mt-5 max-w-[52ch] text-lg text-muted">Seven categories are scored with fixed rules and combined by weight. No AI sets a number. A verified critical concern holds the whole score at 35 or below, so a good average can&apos;t hide it. If too little is known, there is no score.</p></section>
      <section><h2 className="text-3xl sm:text-4xl">What we can&apos;t do</h2><ul className="mt-5 border-t border-line text-lg text-muted [&>li]:border-b [&>li]:border-line [&>li]:py-3"><li>We can&apos;t confirm clear legal title. A property lawyer has to do that.</li><li>We can&apos;t promise returns, rent or savings.</li><li>We can&apos;t see records that aren&apos;t public or that you haven&apos;t shared.</li></ul></section></div></div>
      <section className="wrap py-16 sm:py-24"><h2 className="max-w-[24ch] text-3xl sm:text-5xl">A property brochure tells you the benefits. Who investigates the risks?</h2>
        <div className="mt-14 sm:mt-20"><div className="hidden grid-cols-[1fr_1.35fr] gap-12 border-b-2 border-navy pb-3 font-semibold text-navy md:grid"><p>What the brochure says</p><p>What we check</p></div>
          <ul>{RISKS.map(([t, says, check]) => <li key={t} className="rise grid gap-x-12 gap-y-3 border-b border-line py-7 md:grid-cols-[1fr_1.35fr] md:py-9"><p className="text-2xl tracking-[-0.02em] font-serif text-[#5b708a] sm:text-[2rem] sm:leading-tight">{says}</p><div><h3 className="text-xl">{t}</h3><p className="mt-1.5 max-w-[58ch] text-lg text-muted">{check}</p></div></li>)}</ul>
          <p className="mt-5 text-muted">These are typical brochure phrases, not claims by any one developer.</p></div>
      </section>

      <section className="border-t border-line"><div className="wrap grid gap-12 py-20 sm:py-28 lg:grid-cols-[1fr_1.6fr]">
        {testimonials.length ? <><h2 className="text-4xl sm:text-5xl">What buyers say</h2><ul>{testimonials.map((t) => <li key={t.display_name + t.body} className="border-t border-line py-8 first:border-0 first:pt-0"><p className="text-2xl leading-snug tracking-[-0.015em] text-navy">“{t.body}”</p>{t.financial_benefit && t.benefit_evidence && <p className="mt-3 font-semibold">Documented benefit: {t.financial_benefit}</p>}<p className="mt-4">{t.display_name}, {t.city}. {t.property_category}. Verified purchase.</p></li>)}</ul></>
          : <><div><h2 className="text-4xl sm:text-5xl">What a report can change</h2><p className="mt-5 max-w-[40ch] text-lg text-muted">These are illustrative examples, not real customers. We&apos;ll publish customer stories once they are verified and approved.</p></div><ul>{CASES.map(([t, found, use]) => <li key={t} className="rise border-t border-line py-8 first:border-0 first:pt-0"><p className="text-attention">Illustrative example: {t.charAt(0).toLowerCase() + t.slice(1)}</p><p className="mt-2 text-2xl leading-snug tracking-[-0.015em] text-navy">{found}</p><p className="mt-2 max-w-[58ch] text-lg text-muted">{use}</p></li>)}</ul></>}
      </div></section>

    </>
  );
}
