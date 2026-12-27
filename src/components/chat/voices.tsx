"use client";
import { Pause, Play } from "lucide-react";
import { useState } from "react";
import type { Voices as Data } from "@/lib/services/voices";
/** A slow column that drifts downwards. It stops under the mouse, on keyboard focus, or with the button. */
export function Voices({ data }: { data: Data }) {
  const [paused, setPaused] = useState(false), quote = data.kind !== "examples";
  const list = (copy: boolean) => <ul aria-hidden={copy || undefined} className={copy ? "voices-copy" : undefined}>{data.items.map((v, i) => (
    <li key={i} className="pb-3"><figure className="rounded-lg border border-[#DDE5EE] bg-white p-4">
      {v.title && <p className="font-semibold leading-snug text-navy">{v.title}</p>}
      <blockquote className={quote ? "text-ink" : "mt-1 text-[0.95rem] leading-snug text-muted"}>{quote ? `“${v.body}”` : v.body}</blockquote>
      <figcaption className="mt-2.5 flex items-baseline justify-between gap-3 text-sm"><span className="font-medium text-green">{v.by}</span>{data.kind === "samples" && <span className="shrink-0 text-muted">Sample review</span>}</figcaption></figure></li>))}</ul>;
  return (
    <section aria-labelledby="voices" className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-start justify-between gap-3 pb-3"><div><h2 id="voices" className="text-[1.55rem]">{quote ? "What buyers say" : "What a check can find"}</h2><p className="text-sm text-muted">{{ reviews: "Verified customers, shared with permission", samples: "Made-up examples, until real reviews arrive", examples: "From our fictional sample properties" }[data.kind]}</p></div>
        <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "Start scrolling" : "Stop scrolling"} className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-muted hover:bg-white hover:text-navy motion-reduce:hidden">{paused ? <Play size={17} /> : <Pause size={17} />}</button></div>
      <div className="voices min-h-0 flex-1 overflow-hidden" tabIndex={0} role="group" aria-label="Scrolling list"><div className="voices-track" data-paused={paused} style={{ animationDuration: `${data.items.length * 6}s` }}>{list(false)}{list(true)}</div></div>
    </section>
  );
}
