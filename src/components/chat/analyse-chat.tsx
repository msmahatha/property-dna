"use client";
import { motion, useReducedMotion } from "framer-motion";
import { Briefcase, Building2, Check, CircleEllipsis, CircleHelp, Factory, FileText, HardHat, House, KeyRound, LandPlot, MapPin, Pencil, Phone, Search, Repeat, Rocket, Store, TrendingUp, Trees, TriangleAlert, Wheat, RotateCcw, SendHorizontal, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import home from "@/images/home.webp";
import { samplePicture } from "@/lib/demo/pictures";
import { REGIONAL_UNITS, STANDARD_UNITS } from "@/lib/domain/area";
import { SKIPPED, STATES, WELCOME, activeQuestions, nextQuestion, progress } from "@/lib/intake/flow";
import { CALL_TIMES } from "@/lib/intake/callback";
import { replyTo } from "@/lib/intake/replies";
import type { Voices as VoicesData } from "@/lib/services/voices";
import type { IntakeState } from "@/lib/services/intake";
import { api, cn } from "@/lib/utils";
import { Button } from "../ui/button";
import { Voices } from "./voices";
import { Dialog } from "../ui/dialog";
import { LogoMark } from "../logo";
import { Strand, type Rung, type StrandHandle } from "../strand";

const KEY = "pdna_session_id";
const EXTRACT_LABEL: Record<string, string> = { project: "Project", developer: "Developer", price: "Price", size: "Size", carpet_area: "Carpet area", rera: "RERA number", possession: "Promised possession" };
const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode: the conversation still works, it just can't resume */ } }, del: (k: string) => { try { localStorage.removeItem(k); } catch { /* nothing to clear */ } } };

export interface Sample { label: string; name: string; detail: string; price: string; facts: string[]; found: { title: string; serious: boolean } }
const PROMISES = ["Serious concerns always shown free", "No money taken from builders or brokers", "Not enough evidence? Pay nothing"];
const TOPICS = ["Developer record", "RERA and legal", "Price", "Full cost", "Location", "Rent and resale"];

/** The first screen: one question, asked once. Nothing else competes with it. */
function Start({ samples, busy, error, onStart }: { samples: Sample[]; busy: boolean; error: string; onStart: (v: string) => void }) {
  const [v, setV] = useState("");
  return (
    <div className="edge pb-10 pt-4">
      <section className="on-navy relative isolate flex min-h-[31rem] flex-col justify-center overflow-hidden rounded-xl bg-navy px-6 pb-36 pt-12 text-white sm:h-[calc(100dvh-13rem)] sm:max-h-[40rem] sm:min-h-[29rem] sm:px-12 sm:pb-28">
        <div className="drift absolute inset-x-0 -top-10 bottom-0 -z-20"><Image src={home} alt="" fill priority placeholder="blur" sizes="(max-width: 1200px) 100vw, 1200px" className="object-cover object-[72%_60%] sm:object-[50%_70%]" /></div>
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(8_30_66/0.88),rgb(8_30_66/0.35)_60%,rgb(8_30_66/0.55))] sm:bg-[linear-gradient(90deg,rgb(8_30_66/0.86),rgb(8_30_66/0.55)_38%,transparent_68%)]" />
        <div style={{ "--away": "-50px" } as React.CSSProperties} className="away"><h1 className="max-w-[11ch] text-[3.1rem] leading-[0.97] text-white sm:text-[4.6rem] lg:text-[5.4rem] short:lg:text-[4.5rem]">Get the DNA Test of Your Property.</h1>
          <p className="mt-5 max-w-[36ch] text-lg text-[#DCE8F6] sm:text-xl">Find out what the brochure leaves out, before you pay. The first assessment is free, with no sign-in.</p></div>
      </section>
      <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) onStart(v); }} className="relative z-10 mx-auto -mt-16 w-full max-w-[60rem] px-3 sm:-mt-14 sm:px-6">
        <div className="flex items-center gap-3 rounded-lg bg-white p-3 shadow-[0_0_0_1px_rgb(10_38_80/0.12),0_28px_56px_-28px_rgb(10_38_80/0.6)] focus-within:shadow-[0_0_0_1.5px_#0A2650,0_28px_56px_-28px_rgb(10_38_80/0.6)] sm:p-4">
          <Search size={26} strokeWidth={1.6} className="ml-3 hidden shrink-0 text-green sm:block" aria-hidden />
          <div className="min-w-0 flex-1"><label htmlFor="project" className="block px-3 pt-1 text-[0.95rem] font-medium text-navy">What is the name of the property or project?</label>
            <input id="project" autoFocus className="min-h-11 w-full min-w-0 bg-transparent px-3 text-lg text-ink outline-none placeholder:text-[#5f7187] sm:text-xl" placeholder="Type its name" maxLength={200} autoComplete="off" value={v} onChange={(e) => setV(e.target.value)} /></div>
          <Button size="lg" className="shrink-0" disabled={busy}>{busy ? "Starting" : "Start"}</Button></div>
        {error && <p role="alert" className="mt-3 text-center font-semibold text-critical">{error}</p>}
        <ul className="mt-5 flex flex-col gap-x-8 gap-y-1.5 px-2 text-[0.95rem] text-ink sm:flex-row sm:justify-center">{PROMISES.map((t) => <li key={t} className="flex items-center gap-2 whitespace-nowrap"><Check size={16} strokeWidth={2.5} className="shrink-0 text-green" aria-hidden />{t}</li>)}</ul>
      </form>
      {samples.length > 0 ? <section aria-labelledby="samples" className="px-2 pt-14 sm:px-3 sm:pt-16"><h2 id="samples" className="text-3xl sm:text-[2.6rem]">Three fictional properties, and what we found</h2>
        <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">{samples.map((x) => { const pic = samplePicture(x.name, true); return (
          <li key={x.label}><button type="button" disabled={busy} onClick={() => onStart(x.label)} className="group flex h-full w-full flex-col items-stretch justify-start text-left disabled:opacity-60">
            <span className="relative block aspect-[3/2] overflow-hidden rounded-lg bg-line">{pic && <Image src={pic.src} alt={pic.alt} fill placeholder="blur" sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 380px" className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]" />}</span>
            <span className="mt-4 flex items-baseline justify-between gap-4"><span className="font-serif text-[1.65rem] leading-tight tracking-[-0.02em] text-navy">{x.name}</span><span className="shrink-0 font-serif text-[1.65rem] leading-tight tracking-[-0.02em] text-navy">{x.price}</span></span>
            <span className="mt-1.5 flex items-center gap-1.5 text-muted"><MapPin size={16} aria-hidden className="shrink-0 text-green" />{x.detail}</span>
            <span className="mt-1 block text-muted">{x.facts.join(", ")}</span>
            <span className="mt-3 flex gap-2.5 border-t border-line pt-3 font-medium leading-snug text-ink"><TriangleAlert size={18} aria-hidden className={cn("mt-0.5 shrink-0", x.found.serious ? "text-critical" : "text-attention")} />{x.found.title}</span>
            <span className="mt-auto self-start pt-3 font-medium text-blue-dark underline decoration-blue/40 underline-offset-4 group-hover:decoration-blue">Check this property</span>
          </button></li>); })}</ul></section>
        : <p className="pt-10 text-center"><Link href="/sample-report" className="link">See a sample report first</Link></p>}
      <p className="sr-only">We look into: {TOPICS.join(", ")}.</p>
    </div>
  );
}

/** The opening question, shown before anything is saved. A conversation is created only when someone answers. */
const blank = (isDemo: boolean): IntakeState => {
  const q = nextQuestion({})!;
  return { id: "", stage: "intake", answers: {}, messages: [{ id: "w", sender: "assistant", body: WELCOME }], isDemo, sample: null, documents: [], progress: progress({}), next: { key: q.key, prompt: q.prompt({}), kind: q.kind, options: [], optional: false, placeholder: q.placeholder } };
};

export function AnalyseChat({ samples, isDemo, voices }: { samples: Sample[]; isDemo: boolean; voices: VoicesData }) {
  const [call, setCall] = useState<null | "asking" | { phone: string; when: string }>(null);
  const [s, setS] = useState<IntakeState | null>(null), [busy, setBusy] = useState(true), [error, setError] = useState(""), [fatal, setFatal] = useState(false);
  const [editing, setEditing] = useState<string | null>(null), [confirmed, setConfirmed] = useState(false), [pending, setPending] = useState<string | null>(null);
  const thread = useRef<HTMLDivElement>(null), begun = useRef(false), router = useRouter(), still = useReducedMotion();

  const start = useCallback(async (project?: string) => {
    setBusy(true); setError(""); setFatal(false); setEditing(null); setConfirmed(false);
    const r = await api<IntakeState>("/api/sessions", { project });
    setBusy(false);
    if (!r.data) { setError(r.error!); return; }
    store.set(KEY, r.data.id); setS(r.data);
  }, []);
  useEffect(() => {
    if (begun.current) return; begun.current = true;
    (async () => {
      const p = new URLSearchParams(window.location.search);
      let first: string | undefined; try { first = sessionStorage.getItem("pdna_first") ?? undefined; sessionStorage.removeItem("pdna_first"); } catch { /* unavailable */ }
      const id = p.get("session") ?? (p.has("new") || first ? null : store.get(KEY));
      if (p.has("new") || p.has("session")) window.history.replaceState(null, "", "/analyse");
      if (id) {
        const r = await api<IntakeState>(`/api/sessions/${id}`, undefined, "GET");
        if (r.data && r.data.stage !== "submitted") { store.set(KEY, id); setS(r.data); setBusy(false); return; }
        if (r.code === "network") { setError(r.error!); setFatal(true); setBusy(false); return; }
      }
      if (first) await start(first); else { setS(blank(isDemo)); setBusy(false); }
    })();
  }, [start, isDemo]);
  // The newest message is always in view, whatever the answer area below it needs.
  useEffect(() => { const t = thread.current; t?.scrollTo({ top: t.scrollHeight, behavior: still ? "auto" : "smooth" }); }, [s, busy, editing, still, error, call]);
  const chatting = !!s?.id;
  useEffect(() => { if (chatting) window.scrollTo({ top: 0, behavior: "instant" }); }, [chatting]);

  const send = async (key: string, value: unknown, shown?: string) => {
    if (!s || busy) return;
    setBusy(true); setError(""); setPending(shown ?? null);
    const [r] = await Promise.all([api<IntakeState>(`/api/sessions/${s.id}`, { key, value }), new Promise((done) => setTimeout(done, still ? 0 : 550))]);
    setBusy(false); setPending(null);
    if (r.data) { setS(r.data); setEditing(null); setConfirmed(false); } else setError(r.error!);
  };
  const edit = async (key: string) => {
    if (!s || busy) return; setBusy(true); setError("");
    const r = await api<IntakeState>(`/api/sessions/${s.id}?edit=${key}`, undefined, "GET"); setBusy(false);
    if (r.data) { setS(r.data); setEditing(key); } else setError(r.error!);
  };
  const cancelEdit = async () => { if (!s) return; const r = await api<IntakeState>(`/api/sessions/${s.id}`, undefined, "GET"); if (r.data) setS(r.data); setEditing(null); setError(""); };
  const fill = async () => { if (!s) return; setBusy(true); const r = await api<IntakeState>(`/api/sessions/${s.id}`, { action: "sample" }); setBusy(false); if (r.data) setS(r.data); else setError(r.error!); };
  const submit = async () => {
    if (!s) return; setBusy(true); setError("");
    const r = await api<{ reportId: string }>(`/api/sessions/${s.id}/submit`, { confirmed });
    if (r.data) { store.del(KEY); router.push(`/analysis/${r.data.reportId}?fresh=pay`); } else { setBusy(false); setError(r.error!); }
  };

  const requestCall = async (v: { name: string; phone: string; when: string }) => {
    if (!s) return; setBusy(true); setError("");
    const r = await api<{ phone: string }>(`/api/sessions/${s.id}/callback`, v); setBusy(false);
    if (r.data) setCall({ phone: r.data.phone, when: v.when }); else setError(r.code === "invalid" ? "Check your name and number." : r.error!);
  };

  if (!s) return <div className="mx-auto max-w-2xl px-5 py-20 text-center">{fatal ? <><p role="alert" className="font-semibold text-critical">{error}</p><Button className="mt-4" onClick={() => window.location.reload()}>Try again</Button></> : <p className="text-muted">Opening your conversation</p>}</div>;
  if (!s.id) return <Start samples={samples} busy={busy} error={error} onStart={(v) => start(v)} />;
  const q = s.next, reviewing = s.stage === "confirming" && !editing, lines = toLines(s, !busy && !reviewing, reviewing && !busy);
  if (reviewing && call) {
    lines.push({ id: "call", side: "me", body: "Get a call" }, { id: "call-ask", side: "them", body: "Happy to. What number should we call, and when?" });
    if (call !== "asking") lines.push({ id: "call-to", side: "me", body: `+91 ${call.phone}\n${call.when}` }, { id: "call-done", side: "them", body: "Thanks, your request is with our team. You can get the report now too, if you'd like it before the call." });
  }
  return (
    <div className="edge grid gap-5 py-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <section aria-label="Chat with the PropertyDNA assistant" className="flex h-[calc(100dvh-104px)] min-h-[32rem] min-w-0 flex-col overflow-hidden rounded-xl border border-[#CBD7E3] bg-white lg:max-h-[860px]">
        <header className="relative flex shrink-0 items-center gap-3 px-4 py-3 sm:px-5">
          <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-navy text-white"><LogoMark size={21} accent="#5FD6A8" /></span>
          <div className="min-w-0 flex-1"><h1 className="font-sans text-[1.05rem] whitespace-nowrap font-semibold leading-tight tracking-normal">PropertyDNA assistant</h1><p className="text-sm text-muted">{busy ? "Typing" : reviewing ? "Check your answers" : `Question ${Math.min(s.progress.done + 1, s.progress.total)} of about ${s.progress.total}`}</p></div>
          <Dialog trigger={<button className="group inline-flex min-h-10 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted hover:bg-wash hover:text-navy"><RotateCcw size={15} className="transition-transform duration-500 group-hover:-rotate-180" /><span className="max-sm:sr-only">Start over</span></button>} title="Start over?" description="This opens a new conversation. Your answers here won't carry over."><Button variant="danger" onClick={() => { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); store.del(KEY); setEditing(null); setConfirmed(false); setError(""); setCall(null); setS(blank(isDemo)); }}>Start over</Button></Dialog>
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-line" role="progressbar" aria-label="Conversation progress" aria-valuenow={s.progress.pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-green transition-[width] duration-500" style={{ width: `${s.progress.pct}%` }} /></div>
        </header>

        <div ref={thread} className="chat-paper min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4 pt-5 sm:px-6">
          <div role="log" aria-live="polite" aria-label="Conversation" className="flex flex-col">
            <p className="mx-auto mb-4 rounded-md bg-white/80 px-3 py-1 text-center text-sm text-muted">Automated assistant. You can change any answer.</p>
            {lines.map((l, n) => l.side === "me" ? (
              <div key={l.id} className="mt-3 flex items-center justify-end gap-1">{l.key && l.key !== "documents" && <button onClick={() => edit(l.key!)} disabled={busy} aria-label={`Edit answer: ${l.body}`} className="group grid h-10 w-10 shrink-0 place-items-center rounded-full text-control hover:bg-white hover:text-navy"><Pencil size={15} className="transition-transform duration-300 group-hover:-rotate-12" /></button>}<p className="max-w-[80%] whitespace-pre-line break-words rounded-xl rounded-br-[3px] bg-green px-4 py-2.5 text-white">{l.body}</p></div>)
              : l.id === "summary" ? <Summary key="summary" s={s} onEdit={edit} busy={busy} /> : <Bubble key={l.id} still={!!still} delay={l.fresh ? l.fresh * 0.35 : 0} first={lines[n - 1]?.side !== "them"} last={lines[n + 1]?.side !== "them" && !busy}>{l.body}{l.help && <span className="mt-1 block text-[0.95rem] text-muted">{l.help}</span>}</Bubble>)}
            {pending && <div className="mt-3 flex justify-end"><p className="max-w-[80%] break-words rounded-xl rounded-br-[3px] bg-green px-4 py-2.5 text-white">{pending}</p></div>}
            {busy && <Bubble still={!!still} first last><span role="status" className="flex h-6 items-center gap-1.5">{[0, 1, 2].map((n) => <span key={n} className="typing h-2 w-2 rounded-full bg-control" style={{ animationDelay: `${n * 0.16}s` }} />)}<span className="sr-only">Typing</span></span></Bubble>}
          </div>
        </div>

        <div className="max-h-[62%] shrink-0 overflow-y-auto border-t border-line bg-white px-3 pb-3 pt-3 sm:px-5 sm:pb-4">
          {error && <p role="alert" className="mb-3 font-semibold text-critical">{error}</p>}
          {editing && <p className="mb-2 flex items-center justify-between text-sm font-medium text-green">Editing your answer<button className="text-muted hover:text-navy" onClick={cancelEdit}>Cancel edit</button></p>}
          {reviewing ? (
            call === "asking" ? <><CallForm busy={busy} onSend={requestCall} /><button className="link mt-2 text-sm" onClick={() => { setCall(null); setError(""); }}>Go back</button></>
              : <div><label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-blue" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} /><span>This is the exact project and phase I&apos;m considering.</span></label>
                <div className="mt-3 flex flex-wrap gap-2.5"><Button size="lg" className="flex-1 whitespace-nowrap" disabled={!confirmed || busy} onClick={submit}><FileText size={19} aria-hidden />Get report</Button>{!call && <Button size="lg" variant="secondary" className="flex-1 whitespace-nowrap" disabled={busy} onClick={() => { setError(""); setCall("asking"); }}><Phone size={18} aria-hidden />Get a call</Button>}</div>
                <p className="mt-2.5 text-sm text-muted">You&apos;ll see the price, and any serious concern we find, before you pay.</p></div>
          ) : q && <Composer key={q.key + (editing ?? "")} s={s} q={q} busy={busy} onSend={send} setS={setS} setBusy={setBusy} setError={setError} />}
          {s.sample && !reviewing && !editing && <button className="link mt-2.5 text-sm" onClick={fill} disabled={busy}>Fill in the sample answers</button>}
        </div>
      </section>
      <aside className="flex min-w-0 flex-col gap-5 max-lg:h-[30rem] lg:sticky lg:top-[88px] lg:h-[calc(100dvh-104px)] lg:max-h-[860px] lg:min-h-[32rem]"><Sheet s={s} /><Voices data={voices} /></aside>
    </div>
  );
}

interface Line { id: string; side: "me" | "them"; body: string; key?: string; help?: string; fresh?: number }
/** The conversation as bubbles: what was asked, what was said, and the assistant's reply to it. */
function toLines(s: IntakeState, asking: boolean, reviewing: boolean): Line[] {
  const out: Line[] = [], lastKey = s.messages.findLast((m) => m.sender === "user")?.key;
  for (const m of s.messages) {
    out.push({ id: m.id, side: m.sender === "user" ? "me" : "them", body: m.body, key: m.key });
    const back = m.sender === "user" && m.key ? replyTo(m.key, s.answers) : null;
    if (back) out.push({ id: `${m.id}-reply`, side: "them", body: back, fresh: m.key === lastKey ? 1 : undefined });
  }
  if (asking && s.next) out.push({ id: `q-${s.next.key}`, side: "them", body: s.next.prompt, help: s.next.help, fresh: 2 });
  if (reviewing) out.push({ id: "review", side: "them", body: "That's everything I need. Check it, and change anything that's wrong. Then choose what you'd like next.", fresh: 2 }, { id: "summary", side: "them", body: "" });
  return out;
}

const Bubble = ({ children, still, delay = 0, first, last }: { children: React.ReactNode; still: boolean; delay?: number; first: boolean; last: boolean }) => (
  <motion.div initial={still ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, delay: still ? 0 : delay }} className={cn("flex items-end gap-2", first ? "mt-3" : "mt-1")}>
    <span aria-hidden className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", last && "bg-navy text-white")}>{last && <LogoMark size={15} accent="#5FD6A8" />}</span>
    <div className={cn("max-w-[84%] whitespace-pre-line break-words rounded-xl bg-white px-4 py-2.5 text-ink shadow-[0_1px_1px_rgb(10_38_80/0.1)] sm:max-w-[34rem]", last && "rounded-bl-[3px]")}>{children}</div>
  </motion.div>
);

/** The property as known so far. Each question is one bar. Answering fills it in, and skipping leaves it empty. */
function Sheet({ s }: { s: IntakeState }) {
  const rungs = activeQuestions(s.answers).map((q): Rung => (s.answers[q.key] && s.answers[q.key].value !== SKIPPED ? "on" : null)), key = rungs.join(), known = rungs.filter(Boolean).length, strand = useRef<StrandHandle | null>(null);
  useEffect(() => { strand.current?.push(0.06); }, [key]);
  return (
    <div className="stage hidden shrink-0 overflow-hidden px-5 pb-5 pt-4 lg:block">
      <p className="flex items-baseline justify-between gap-4"><span className="font-medium">Your property&apos;s DNA</span><span className="text-sm text-muted">{known} {known === 1 ? "detail" : "details"} so far</span></p>
      <Strand rungs={rungs} dark handle={strand} wave={190} width={5} className="mt-3 h-[4.5rem] w-full" />
    </div>
  );
}

/** Where, when and whom to call. */
function CallForm({ busy, onSend }: { busy: boolean; onSend: (v: { name: string; phone: string; when: string }) => void }) {
  const [f, setF] = useState({ name: "", phone: "", when: CALL_TIMES[0] as string });
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSend(f); }} className="grid grid-cols-2 items-end gap-3">
      <label className="block text-sm font-semibold">Your name<input required minLength={2} maxLength={80} autoComplete="name" className="field mt-1" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></label>
      <label className="block text-sm font-semibold">Mobile number<input required type="tel" inputMode="tel" autoComplete="tel" maxLength={16} className="field mt-1" placeholder="98765 43210" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
      <label className="col-span-2 block text-sm font-semibold sm:col-span-1">Best time<select className="field mt-1" value={f.when} onChange={(e) => setF({ ...f, when: e.target.value })}>{CALL_TIMES.map((t) => <option key={t}>{t}</option>)}</select></label>
      <Button className="col-span-2 min-h-12 sm:col-span-1" disabled={busy}>Request the call</Button>
      <p className="col-span-2 text-sm text-muted">We&apos;ll use this number only to call you about this property.</p>
    </form>
  );
}

function Summary({ s, onEdit, busy }: { s: IntakeState; onEdit: (k: string) => void; busy: boolean }) {
  const rows = activeQuestions(s.answers).filter((q) => q.key !== "documents" && s.answers[q.key]);
  return (
    <div className="panel mt-3 sm:ml-10 sm:max-w-[36rem]" data-testid="summary"><h2 className="border-b border-line px-5 py-4 text-lg">Your property</h2>
      <dl className="divide-y divide-line">{rows.map((q) => <div key={q.key} className="flex items-center gap-3 px-5 py-2.5"><dt className="w-32 shrink-0 text-muted sm:w-44">{q.label}</dt><dd className="min-w-0 flex-1 break-words font-semibold">{s.answers[q.key].display}</dd><button disabled={busy} onClick={() => onEdit(q.key)} className="rounded p-1.5 text-sm font-semibold text-blue-dark hover:bg-wash" aria-label={`Edit ${q.label}`}>Edit</button></div>)}
        {s.documents.length > 0 && <div className="flex gap-3 px-5 py-2.5"><dt className="w-32 shrink-0 text-muted sm:w-44">Documents</dt><dd className="font-semibold">{s.documents.map((d) => d.name).join(", ")}</dd></div>}</dl></div>
  );
}

const ic = { size: 19, className: "text-green", "aria-hidden": true } as const;
/** Pictures for the choices people make most, so an answer can be found at a glance. */
const ICONS: Record<string, Record<string, React.ReactNode>> = {
  type: { apartment: <Building2 {...ic} />, independent_house: <House {...ic} />, villa: <Trees {...ic} />, residential_plot: <LandPlot {...ic} />, commercial_office: <Briefcase {...ic} />, retail_shop: <Store {...ic} />, agricultural_land: <Wheat {...ic} />, industrial: <Factory {...ic} />, other: <CircleEllipsis {...ic} /> },
  status: { pre_launch: <Rocket {...ic} />, under_construction: <HardHat {...ic} />, ready: <KeyRound {...ic} />, resale: <Repeat {...ic} />, vacant_land: <LandPlot {...ic} />, unknown: <CircleHelp {...ic} /> },
  purpose: { personal: <House {...ic} />, rental: <KeyRound {...ic} />, long_term: <TrendingUp {...ic} />, short_term: <Repeat {...ic} />, business: <Briefcase {...ic} />, other: <CircleEllipsis {...ic} /> },
};

interface CP { s: IntakeState; q: NonNullable<IntakeState["next"]>; busy: boolean; onSend: (k: string, v: unknown, shown?: string) => void; setS: (s: IntakeState) => void; setBusy: (b: boolean) => void; setError: (e: string) => void }
const Chip = ({ children, onClick, disabled, strong }: { children: React.ReactNode; onClick: () => void; disabled: boolean; strong?: boolean }) => <button type="button" data-suggested={strong || undefined} onClick={onClick} disabled={disabled} className={cn("inline-flex min-h-11 items-center gap-2 rounded-md border px-3 py-1.5 font-medium sm:min-h-12 sm:gap-2.5 sm:px-5 sm:py-2 transition-[background-color,border-color,transform] active:scale-[0.95] disabled:opacity-50 [&_svg]:transition-transform [&_svg]:duration-300 hover:[&_svg]:-rotate-6 hover:[&_svg]:scale-110", strong ? "border-navy bg-navy text-white hover:bg-blue-dark" : "border-[#B9C8D8] bg-white text-navy hover:border-navy hover:bg-navy hover:text-white [&:hover_svg]:text-mint")}>{children}</button>;

function Composer(p: CP) {
  const { q, busy, onSend } = p, init = (q.initial as { value?: unknown; display?: string } | undefined);
  const chips = (q.options.length > 0 || q.suggestion || q.optional) && q.kind !== "upload" && (
    <div className={"mb-2.5 flex flex-wrap gap-1.5 sm:mb-3 sm:gap-2"}>
      {q.suggestion && <Chip strong disabled={busy} onClick={() => onSend(q.key, q.kind === "location" ? JSON.parse(q.suggestion!.value) : q.suggestion!.value, q.suggestion!.label)}>{q.suggestion.label}</Chip>}
      {q.options.filter((o) => o.label !== q.suggestion?.label).map((o) => <Chip key={o.value} disabled={busy} onClick={() => onSend(q.key, o.value, o.label)}>{ICONS[q.key]?.[o.value]}{o.label}</Chip>)}
      {q.optional && <Chip disabled={busy} onClick={() => onSend(q.key, SKIPPED, "Skip")}>Skip</Chip>}
    </div>);
  if (q.kind === "location") return <>{chips}<LocationForm {...p} init={init?.value as Record<string, string> | undefined} /></>;
  if (q.kind === "area") return <>{chips}<AreaForm {...p} init={init?.value as { value: number; unit: string } | undefined} /></>;
  if (q.kind === "upload") return <Uploads {...p} />;
  return <>{chips}<TextForm {...p} init={q.kind === "text" ? init?.display : undefined} /></>;
}
function TextForm({ q, busy, onSend, init }: CP & { init?: string }) {
  const [v, setV] = useState(init ?? ""), ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (window.matchMedia("(pointer: fine)").matches) ref.current?.focus({ preventScroll: true }); }, []);
  return <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) onSend(q.key, v, v); }} className="flex items-center gap-2 rounded-lg border border-[#8295ab] bg-white p-1.5 pl-2 focus-within:border-navy focus-within:ring-1 focus-within:ring-navy"><input ref={ref} aria-label={q.prompt} className="min-h-12 min-w-0 flex-1 bg-transparent px-3 text-base sm:px-4 sm:text-lg text-ink outline-none placeholder:text-[#5f7187]" placeholder={q.placeholder ?? (q.options.length ? "Or type your answer" : "Type your answer")} readOnly={busy} value={busy ? "" : v} maxLength={200} onChange={(e) => setV(e.target.value)} autoComplete="off" /><Button aria-label="Send" disabled={busy || !v.trim()} className="h-12 w-12 shrink-0 px-0"><SendHorizontal size={20} /></Button></form>;
}
function LocationForm({ q, busy, onSend, init }: CP & { init?: Record<string, string> }) {
  const [f, setF] = useState({ state: "", city: "", locality: "", sector: "", pin: "", ...init });
  const inp = (k: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="block text-sm font-semibold">{label}<input className="field mt-1" readOnly={busy} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} maxLength={120} {...props} /></label>;
  return <form onSubmit={(e) => { e.preventDefault(); onSend(q.key, f, [f.locality, f.city].filter(Boolean).join(", ")); }} className="grid grid-cols-2 items-end gap-3">
    <label className="block text-sm font-semibold">State<select className="field mt-1" value={f.state} onChange={(e) => setF({ ...f, state: e.target.value })}><option value="">Choose a state</option>{STATES.map((x) => <option key={x}>{x}</option>)}</select></label>
    {inp("city", "City or district")}{inp("locality", "Locality or area")}{inp("sector", "Sector or address (optional)")}{inp("pin", "PIN code (optional)", { inputMode: "numeric", maxLength: 6 })}<Button className="self-end" disabled={busy}>Continue</Button></form>;
}
function AreaForm({ q, busy, onSend, init }: CP & { init?: { value: number; unit: string } }) {
  const [v, setV] = useState(init ? String(init.value) : ""), [u, setU] = useState(init?.unit ?? "sqft");
  return <form onSubmit={(e) => { e.preventDefault(); onSend(q.key, { value: v, unit: u }, v); }} className="flex flex-wrap gap-2"><input aria-label="Size" className="field min-h-12 min-w-0 flex-1 basis-32" inputMode="decimal" placeholder="1,850" value={v} onChange={(e) => setV(e.target.value)} /><select aria-label="Unit" className="field min-h-12 w-auto" value={u} onChange={(e) => setU(e.target.value)}><optgroup label="Standard">{Object.entries(STANDARD_UNITS).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</optgroup><optgroup label="Regional">{Object.entries(REGIONAL_UNITS).map(([k, x]) => <option key={k} value={k}>{x.label}</option>)}</optgroup></select><Button className="min-h-12" disabled={busy || !v.trim()}>Continue</Button></form>;
}
function Uploads({ s, q, busy, onSend, setS, setBusy, setError }: CP) {
  const input = useRef<HTMLInputElement>(null);
  const upload = async (file: File) => {
    setError(""); if (file.size > 10 * 1024 * 1024) return setError("That file is over 10 MB. Upload a smaller one.");
    setBusy(true); const fd = new FormData(); fd.append("file", file);
    try { const r = await fetch(`/api/sessions/${s.id}/documents`, { method: "POST", body: fd }), d = await r.json(); if (r.ok) setS(d); else setError(d.error); } catch { setError("The upload didn't finish. Check your connection and try again."); }
    setBusy(false); if (input.current) input.current.value = "";
  };
  return (
    <div className="space-y-3">
      {s.documents.map((d) => <Doc key={d.id + d.status} d={d} s={s} busy={busy} setS={setS} setError={setError} />)}
      <div className="flex flex-wrap gap-2"><input ref={input} id="file" type="file" accept="application/pdf,image/jpeg,image/png" className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        {s.documents.length < 5 && <Button variant="secondary" disabled={busy} onClick={() => input.current?.click()}><Upload size={18} />{s.documents.length ? "Add another file" : "Choose a file"}</Button>}
        <Button disabled={busy} onClick={() => onSend(q.key, s.documents.length ? `${s.documents.length} ${s.documents.length === 1 ? "file" : "files"} added` : SKIPPED, s.documents.length ? "Continue" : "Skip")}>{s.documents.length ? "Continue" : "Skip"}</Button></div>
    </div>
  );
}
function Doc({ d, s, busy, setS, setError }: { d: IntakeState["documents"][number]; s: IntakeState; busy: boolean; setS: (s: IntakeState) => void; setError: (e: string) => void }) {
  const fields = Object.entries(d.extraction ?? {}), [pick, setPick] = useState<Record<string, boolean>>({}), [val, setVal] = useState<Record<string, string>>(d.extraction ?? {});
  const apply = async () => {
    const r = await api<IntakeState & { problems: string[] }>(`/api/documents/${d.id}`, { accept: Object.fromEntries(fields.filter(([k]) => pick[k]).map(([k]) => [k, val[k]])) });
    if (r.data) { setS(r.data); if (r.data.problems.length) setError(r.data.problems.join(" ")); } else setError(r.error!);
  };
  const remove = async () => { const r = await api<IntakeState>(`/api/documents/${d.id}`, undefined, "DELETE"); if (r.data) setS(r.data); else setError(r.error!); };
  return (
    <div className="panel p-4"><div className="flex items-center gap-2"><FileText size={18} className="shrink-0 text-muted" /><span className="min-w-0 flex-1 truncate font-semibold">{d.name}</span><button onClick={remove} aria-label={`Remove ${d.name}`} className="p-1.5 text-muted hover:text-critical"><Trash2 size={17} /></button></div>
      {d.status === "extracted" && <div className="mt-3"><p className="text-muted">We read these from the file. Tick what&apos;s right, and it will replace your earlier answer.</p><ul className="mt-2 space-y-2">{fields.map(([k]) => <li key={k} className="flex items-center gap-3"><input type="checkbox" id={`${d.id}-${k}`} className="h-5 w-5 shrink-0 accent-blue" checked={!!pick[k]} onChange={(e) => setPick({ ...pick, [k]: e.target.checked })} /><label htmlFor={`${d.id}-${k}`} className="w-32 shrink-0 text-sm font-semibold">{EXTRACT_LABEL[k]}</label><input aria-label={`${EXTRACT_LABEL[k]} from file`} className="field py-1.5" value={val[k]} onChange={(e) => setVal({ ...val, [k]: e.target.value })} /></li>)}</ul><Button size="sm" className="mt-3" disabled={busy} onClick={apply}>{Object.values(pick).some(Boolean) ? "Use ticked details" : "Use none of these"}</Button></div>}
      {d.status === "nothing_found" && <p className="mt-2 text-muted">Saved. We didn&apos;t find labelled property details in it, so an analyst will read it.</p>}
      {d.status === "unavailable" && <p className="mt-2 text-muted">Saved. We can&apos;t read this file automatically, so an analyst will.</p>}
      {d.status === "confirmed" && <p className="mt-2 font-semibold text-good">Checked by you</p>}</div>
  );
}
