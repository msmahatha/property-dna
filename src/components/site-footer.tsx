import Link from "next/link";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

type Links = readonly (readonly [string, string])[];
const PRODUCT = [["Analyse a property", "/analyse"], ["How it works", "/how-it-works"], ["Sample report", "/sample-report"], ["Pricing", "/pricing"]] as const;
const COMPANY = [["About", "/about"], ["FAQs", "/faq"], ["Contact", "/contact"]] as const;
const LEGAL = [["Privacy", "/privacy"], ["Terms", "/terms"], ["Refunds", "/refund"]] as const;

/** Three panes that light up, one after another, when their floor is pointed at. */
const Panes = () => <span aria-hidden className="flex shrink-0 gap-1.5">{[0, 1, 2].map((i) => <span key={i} style={{ transitionDelay: `${i * 60}ms` }} className="h-5 w-3 rounded-[2px] bg-white/18 transition-[background-color,box-shadow] duration-200 group-hover:bg-[#FFE2A0] group-hover:shadow-[0_0_10px_rgb(255_226_160/0.7)] group-focus-visible:bg-[#FFE2A0]" />)}</span>;

/** A row of unlit windows, and the way in. */
const GroundFloor = ({ door = "right-5" }: { door?: string }) => <div aria-hidden className="relative h-12 border-t border-white/15"><span className={cn("absolute bottom-0 flex h-9 w-12 gap-0.5 rounded-t-md border-2 border-b-0 border-white/45 bg-white/15 p-0.5", door)}><span className="flex-1 bg-[#FFE2A0]/80" /><span className="flex-1 bg-[#FFE2A0]/80" /></span></div>;

/** Each group of links is a building, and each link is a floor. */
function Block({ title, links, className, roof, drop }: { drop: string; title: string; links: Links; className: string; roof: React.ReactNode }) {
  return (
    <nav aria-label={title} style={{ "--drop": drop } as React.CSSProperties} className={cn("relative rounded-t-lg text-white", className)}>
      <div aria-hidden className="absolute inset-x-0 bottom-full">{roof}</div>
      <h2 className="px-4 pb-2.5 pt-4 text-[1.4rem] text-white sm:px-5">{title}</h2>
      <ul>{links.map(([label, href]) => <li key={href} className="border-t border-white/15"><Link href={href} className="group flex min-h-12 items-center justify-between gap-3 px-4 font-medium hover:bg-white/8 sm:px-5">{label}<span className="hidden sm:block"><Panes /></span></Link></li>)}</ul>
      <GroundFloor />
    </nav>
  );
}

/** The rest of the city, far off. */
const Distance = () => (
  <svg viewBox="0 0 1600 300" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 h-[300px] w-full" aria-hidden>
    <path style={{ "--drop": "90px" } as React.CSSProperties} fill="#DCE8F2" d="M0 300V150h70v-40h60v60h50V70h26V48h34v22h26v110h70V96h84v54h46V40l34-26 34 26v130h60v-60h90v44h40V64h30V44h20v20h34v96h76V92h70v70h44V34h22V10h8v24h40v120h62V84h84v72h50V52h36V36h28v16h30v104h60V104h72v56h42V74h64v226Z" />
    <path style={{ "--drop": "150px" } as React.CSSProperties} fill="#C9DAE8" d="M0 300v-88h96v-34h78v44h70v-72h64v62h92v-40h70v52h84v-86h56v74h104v-46h78v40h90v-70h60v78h96v-44h74v36h88v-66h66v60h84v-34h76v42h74v92Z" />
  </svg>
);

export const SiteFooter = () => (
  <footer className="street on-navy relative isolate mt-20 overflow-hidden pt-24 print:hidden sm:pt-32">
    <div className="absolute inset-x-0 bottom-24 -z-10 h-[300px]"><Distance /></div>
    <div className="mx-auto grid w-full max-w-[1200px] grid-cols-[1.15fr_1fr] items-end gap-x-3 px-4 sm:grid-cols-[1.25fr_1fr_1fr] sm:px-6 lg:grid-cols-[1.5fr_1.15fr_1fr_1fr] lg:gap-x-4">
      <div style={{ "--drop": "60px" } as React.CSSProperties} className="relative hidden rounded-t-lg bg-navy text-white lg:block">
        <div aria-hidden className="absolute inset-x-0 bottom-full h-14"><span className="absolute bottom-0 left-6 h-8 w-28 rounded-t-md bg-navy" /><span className="absolute bottom-8 left-12 h-6 w-0.5 bg-navy" /><span className="absolute bottom-0 right-8 h-3 w-1 bg-navy" /><span className="absolute bottom-0 right-14 h-3 w-1 bg-navy" /><span className="absolute bottom-3 right-7 h-6 w-9 rounded-t-lg bg-navy" /></div>
        <div className="p-6 pb-7"><Link href="/" aria-label="PropertyDNA home" className="inline-block"><Logo className="text-white" accent="#5FD6A8" /></Link><p className="mt-5 max-w-[24ch] font-serif text-[1.9rem] leading-[1.12] tracking-[-0.02em]">Know what you&apos;re buying, from the foundation up.</p><p className="mt-3 max-w-[36ch] text-[#C6D8F0]">Independent research for property buyers. We don&apos;t list, sell or broker property.</p></div>
        <div aria-hidden className="grid grid-cols-8 gap-2 border-t border-white/15 px-6 py-4">{Array.from({ length: 16 }, (_, i) => <span key={i} className={cn("h-6 rounded-[2px]", [1, 4, 6, 10, 15].includes(i) ? "bg-[#FFE2A0]/85" : "bg-white/14")} />)}</div>
        <GroundFloor door="left-6" />
      </div>
      <Block drop="150px" title="Product" links={PRODUCT} className="bg-[#12458A]" roof={<div className="relative h-10"><span className="absolute bottom-0 left-1/2 h-6 w-14 -translate-x-1/2 rounded-t-md bg-[#12458A]" /></div>} />
      <Block drop="220px" title="Company" links={COMPANY} className="bg-green" roof={<svg viewBox="0 0 200 40" preserveAspectRatio="none" className="block h-9 w-full translate-y-2"><path fill="#0A7A55" d="M0 40 100 0l100 40Z" /></svg>} />
      <Block drop="300px" title="Legal" links={LEGAL} className="hidden bg-navy sm:block" roof={<div className="relative h-9"><span className="absolute bottom-0 left-4 h-3 w-1 bg-navy" /><span className="absolute bottom-0 left-10 h-3 w-1 bg-navy" /><span className="absolute bottom-3 left-3 h-5 w-9 rounded-t-lg bg-navy" /><span className="absolute bottom-0 right-7 h-8 w-0.5 bg-navy" /></div>} />
    </div>
    <div className="relative z-10 bg-deep text-sm text-[#C6D8F0]"><div className="mx-auto flex min-h-24 w-full max-w-[1200px] flex-wrap items-center justify-between gap-x-10 gap-y-2 px-4 py-6 sm:px-6">
      {/* On a phone two buildings fill the street, so these links sit on the pavement. */}
      <nav aria-label="Legal" className="w-full sm:hidden"><ul className="flex gap-x-6 text-base font-medium text-white">{LEGAL.map(([l, h]) => <li key={h}><Link href={h} className="inline-flex min-h-11 items-center">{l}</Link></li>)}</ul></nav><p className="max-w-[72ch]">PropertyDNA provides research, not legal, tax or investment advice. It isn&apos;t proof of title and doesn&apos;t replace a property lawyer.</p><p>© {new Date().getFullYear()} PropertyDNA</p></div></div>
  </footer>
);
