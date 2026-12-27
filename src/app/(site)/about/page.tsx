import type { Metadata } from "next";
import Image from "next/image";
import home from "@/images/home.webp";
export const metadata: Metadata = { title: "About" };
const NOT = ["We don't list property or run a marketplace.", "We don't earn commission from developers, brokers or lenders.", "We don't let anyone pay to change a finding."];
const EVIDENCE = ["Each finding names its source and the date it was checked.", "An allegation is labelled as one until an authority decides it.", "Missing information is shown as missing. We don't count it as a risk, and we don't hide it.", "A report says it was reviewed by an analyst only when one did."];
const Rules = ({ items }: { items: string[] }) => <ul className="mt-6 border-t border-line">{items.map((x) => <li key={x} className="border-b border-line py-4 text-lg">{x}</li>)}</ul>;
export default function Page() {
  return (
    <div className="edge pb-10 pt-4">
      <div className="stage overflow-hidden px-6 py-14 sm:px-12 sm:py-24"><div className="drift absolute inset-0 -z-20"><Image src={home} alt="" fill priority placeholder="blur" sizes="1200px" className="object-cover object-[60%_65%]" /></div><div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(8_30_66/0.93),rgb(8_30_66/0.72)_55%,rgb(8_30_66/0.55))]" /><h1 className="max-w-[13ch] text-5xl leading-[0.95] sm:text-8xl">We work for the buyer. Nobody else.</h1>
        <div className="mt-12 grid gap-6 text-lg text-[#E3ECF7] sm:ml-auto sm:max-w-3xl sm:grid-cols-2 sm:gap-12 sm:text-xl"><p>A home or a plot is often the biggest purchase a family makes. The person explaining it to you is usually the person selling it.</p><p>PropertyDNA researches a property on behalf of the buyer or investor, and shows the evidence behind every point.</p></div></div>
      <div className="grid gap-x-16 gap-y-14 px-2 py-16 sm:px-12 sm:py-24 lg:grid-cols-2"><section><h2 className="text-3xl sm:text-5xl">What we don&apos;t do</h2><Rules items={NOT} /></section><section><h2 className="text-3xl sm:text-5xl">How we treat evidence</h2><Rules items={EVIDENCE} /></section></div>
    </div>
  );
}
