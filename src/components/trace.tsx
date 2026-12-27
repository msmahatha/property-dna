"use client";
import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/utils";

/** What a step is doing now. Rows only ever show a step that has really started. */
export interface TraceRow { key: string; label: string; icon: React.ReactNode; detail?: React.ReactNode; state: "running" | "done" | "attention" | "failed" }

const TRUNK = 12.5, BEND = 7, TIP = 30, MID = 22;
/** The line that ties the steps together. One drawing per row, so the joints meet exactly. */
const Rail = ({ first, last }: { first: boolean; last: boolean }) => (
  <svg aria-hidden width={TIP} className="pointer-events-none absolute inset-y-0 left-0 h-full overflow-visible stroke-current opacity-35" fill="none">
    <path d={`M${TRUNK} ${first ? -8 : 0}V${MID - BEND}Q${TRUNK} ${MID} ${TRUNK + BEND} ${MID}H${TIP}`} />
    {!last && <line x1={TRUNK} x2={TRUNK} y1={MID - BEND} y2="100%" />}
  </svg>
);

/** A band of light passes over the words while work is under way. */
export const Shimmer = ({ children, className }: { children: React.ReactNode; className?: string }) => <span className={cn("shimmer", className)}>{children}</span>;

/** Work shown as it happens: a title, and the steps hanging from it. It folds away once everything is done, and opens again on request. */
export function Trace({ title, working, rows, open: fixed, className }: { title: string; working: boolean; rows: TraceRow[]; open?: boolean; className?: string }) {
  const [chosen, setChosen] = useState<boolean | null>(fixed ?? null), id = useId(), open = chosen ?? working;
  return (
    <div className={className}>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setChosen(!open)} className="flex min-h-11 items-center gap-2.5 text-left font-medium"><ChevronDown size={18} aria-hidden className={cn("ml-[3px] shrink-0 transition-transform duration-200", !open && "-rotate-90")} />{working ? <Shimmer>{title}</Shimmer> : title}</button>
      <div id={id} inert={!open} className={cn("grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]", open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
        <ol className="min-h-0 overflow-hidden">{rows.map((r, i) => (
          <li key={r.key} className="trace-row relative flex gap-3 pb-1.5 pt-2.5 pl-9" style={{ animationDelay: `${working ? 0 : i * 65}ms` }}>
            <Rail first={i === 0} last={i === rows.length - 1 && !working} />
            <span className={cn("grid h-6 w-6 shrink-0 place-items-center", r.state === "attention" ? "text-attention" : r.state === "failed" ? "text-critical" : "text-good")}>{r.state === "running" ? <span aria-hidden className="h-[18px] w-[18px] animate-spin rounded-full border-2 border-current/25 border-t-current" /> : r.icon}</span>
            <div className="min-w-0"><p className="font-medium">{r.label}{r.state === "running" && <span className="sr-only">, in progress</span>}</p>{r.detail && <p className="text-[0.95rem] leading-snug text-muted">{r.detail}</p>}</div>
          </li>))}</ol>
      </div>
    </div>
  );
}
