"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/utils";
import { Strand, type Rung } from "../strand";
import { Trace } from "../trace";
import { jobRows, type Job } from "./steps";

const PACE = 420;
/**
 * Research as it happens. Steps can finish faster than anyone can read, so they are shown one at a time,
 * each with its real status and result. Nothing appears before it has started.
 */
export function ResearchProgress({ id, initial, done = false, pay = false }: { pay?: boolean; id: string; initial: Job[]; done?: boolean }) {
  const [jobs, setJobs] = useState(initial), [ready, setReady] = useState(done), [problem, setProblem] = useState(""), [shown, setShown] = useState(0), router = useRouter();
  useEffect(() => {
    if (done) return;
    let stop = false, t: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const r = await api<{ jobs: Job[]; ready: boolean; failed: boolean }>(`/api/reports/${id}/status`, undefined, "GET");
      if (stop) return;
      if (r.data) { setJobs(r.data.jobs); setProblem(r.data.failed ? "We couldn't finish this. An analyst has been asked to look." : ""); if (r.data.ready) return setReady(true); if (r.data.failed) return; } else setProblem(r.error!);
      t = setTimeout(poll, 1000);
    };
    poll(); return () => { stop = true; clearTimeout(t); };
  }, [id, done]);
  useEffect(() => { window.scrollTo({ top: 0, behavior: "instant" }); }, []);
  const rows = jobRows(jobs), visible = rows.slice(0, shown), finished = ready && shown >= rows.length;
  useEffect(() => {
    const quick = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (finished) { const t = setTimeout(() => { router.replace(`/analysis/${id}${pay ? "?next=pay" : ""}`); router.refresh(); }, quick ? 0 : 900); return () => clearTimeout(t); }
    if (shown < rows.length) { const t = setTimeout(() => setShown(quick ? rows.length : shown + 1), quick ? 0 : PACE); return () => clearTimeout(t); }
  }, [shown, rows.length, finished, id, router, pay]);
  const strand = { rungs: jobs.map((j, i): Rung => (i >= shown ? null : j.status === "completed" ? "on" : j.status === "needs_analyst" ? "attention" : j.status === "failed" ? "critical" : null)), dark: true, turning: !problem && !finished, width: 7 };
  return (
    <div className="edge py-4"><div className="stage relative min-h-[calc(100dvh-104px)] overflow-hidden px-5 py-8 sm:px-10 sm:py-10">
      <div className="lg:pr-72"><h1 className="text-5xl sm:text-6xl">Researching your property</h1>
        <Strand {...strand} wave={316} className="mt-6 h-28 w-full lg:hidden" />
        <div aria-live="polite"><Trace open working={!finished && !problem} title={problem ? "Stopped" : finished ? "Your assessment is ready" : "Checking the records"} rows={visible} className="mt-4 text-[1.05rem]" /></div>
        {problem && <p role="alert" className="mt-6 font-semibold text-critical">{problem}</p>}</div>
      <Strand {...strand} vertical wave={340} className="absolute inset-y-0 right-16 hidden h-full w-40 lg:block" />
    </div></div>
  );
}
