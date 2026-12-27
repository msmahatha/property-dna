"use client";
import { FileText, MessageCircleQuestion, SendHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/utils";
import { Shimmer, Trace } from "../trace";
import { Button } from "../ui/button";
interface Msg { sender: "user" | "assistant"; body: string; sections?: { key: string; title: string }[] }
const STARTERS = ["Is this property overpriced?", "What are the biggest risks?", "What should I negotiate?", "How much rent can I expect?", "What if possession is delayed?", "Which documents are missing?", "Explain this report in simple Hindi."];
export function Assistant({ id, initial }: { id: string; initial: Msg[] }) {
  const [open, setOpen] = useState(false), [msgs, setMsgs] = useState(initial), [v, setV] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null), opener = useRef<HTMLButtonElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [msgs, open, busy]);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);
  const close = () => { setOpen(false); requestAnimationFrame(() => opener.current?.focus()); };
  const ask = async (question: string) => {
    if (busy || question.trim().length < 2) return;
    setError(""); setV(""); setMsgs((m) => [...m, { sender: "user", body: question }]); setBusy(true);
    const r = await api<{ answer: string; sections: Msg["sections"] }>(`/api/reports/${id}/ask`, { question }); setBusy(false);
    if (r.data) setMsgs((m) => [...m, { sender: "assistant", body: r.data!.answer, sections: r.data!.sections }]); else { setError(r.error!); setMsgs((m) => m.slice(0, -1)); setV(question); }
  };
  if (!open) return <Button size="lg" variant="primary" className="fixed bottom-5 right-5 z-40 shadow-sheet print:hidden" onClick={() => setOpen(true)} ref={opener}><MessageCircleQuestion size={20} />Ask about this report</Button>;
  return (
    <section aria-label="Report assistant" onKeyDown={(e) => e.key === "Escape" && close()} className="fixed inset-x-0 bottom-0 z-40 flex h-[82dvh] flex-col border border-line bg-white shadow-sheet sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[620px] sm:max-h-[84dvh] sm:w-[430px] overflow-hidden rounded-t-xl sm:rounded-xl print:hidden">
      <header className="flex items-center justify-between bg-navy px-6 py-4 text-white"><div><h2 className="text-lg text-white">Ask about this report</h2><p className="text-sm text-[#C6D8F0]">English, Hindi or Hinglish</p></div><button onClick={close} aria-label="Close assistant" className="on-navy grid h-10 w-10 place-items-center rounded-md bg-white/14 hover:bg-white/25"><X size={20} /></button></header>
      <div ref={box} role="log" aria-live="polite" className="flex-1 space-y-4 overflow-y-auto p-5">
        {!msgs.length && <><p className="text-muted">I answer only from this report, and I&apos;ll tell you when something isn&apos;t in it.</p><ul className="space-y-2">{STARTERS.map((s) => <li key={s}><button onClick={() => ask(s)} className="w-full rounded-md border border-[#B9C8D8] px-4 py-2 text-left font-semibold text-navy hover:border-navy hover:bg-navy hover:text-white">{s}</button></li>)}</ul></>}
        {msgs.map((m, i) => m.sender === "user" ? <p key={i} className="ml-auto w-fit max-w-[85%] rounded-lg rounded-br-md bg-navy px-4 py-2.5 text-white">{m.body}</p> : <div key={i} className="max-w-[94%]"><p className="whitespace-pre-line">{m.body}</p>{!!m.sections?.length && <Trace className="mt-1 text-[0.95rem]" working={false} title={`Read from ${m.sections.length} ${m.sections.length === 1 ? "part" : "parts"} of your report`} rows={m.sections.map((s) => ({ key: s.key, state: "done", icon: <FileText size={18} strokeWidth={1.75} aria-hidden />, label: s.title, detail: <a href={`#${s.key}`} className="link" onClick={() => window.innerWidth < 640 && setOpen(false)}>Go to this part</a> }))} />}</div>)}
        {busy && <p role="status" className="font-medium text-navy"><Shimmer>Reading your report</Shimmer></p>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); ask(v); }} className="border-t border-line p-4">{error && <p role="alert" className="mb-2 font-semibold text-critical">{error}</p>}<div className="flex gap-2"><input ref={input} aria-label="Your question" className="field flex-1" maxLength={500} placeholder="Type a question" value={v} onChange={(e) => setV(e.target.value)} /><Button aria-label="Send question" className="w-12 px-0" disabled={busy || v.trim().length < 2}><SendHorizontal size={19} /></Button></div></form>
    </section>
  );
}
