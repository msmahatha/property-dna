"use client";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
/** The report's contents, with the part being read marked. */
export function SectionNav({ sections }: { sections: readonly (readonly [string, string])[] }) {
  const [now, setNow] = useState(sections[0][0]);
  useEffect(() => {
    const read = () => { const at = sections.filter(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) < 180); setNow((at.at(-1) ?? sections[0])[0]); };
    read(); window.addEventListener("scroll", read, { passive: true }); return () => window.removeEventListener("scroll", read);
  }, [sections]);
  return <ul className="flex gap-1 overflow-x-auto pb-2 lg:block lg:overflow-visible">{sections.map(([id, label]) => <li key={id} className="shrink-0"><a href={`#${id}`} aria-current={now === id ? "true" : undefined} className={cn("block border-b-2 border-transparent px-3 py-1.5 font-medium transition-colors lg:border-b-0 lg:border-l-2 lg:px-4", now === id ? "border-navy text-navy" : "text-muted hover:text-navy")}>{label}</a></li>)}</ul>;
}
