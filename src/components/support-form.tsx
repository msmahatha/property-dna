"use client";
import { useState } from "react";
import { api } from "@/lib/utils";
import { Button } from "./ui/button";
export function SupportForm({ kind = "support", reportId, signedIn, subject: fixed, button = "Send message", placeholder, onDone }: { kind?: "support" | "correction" | "deletion"; reportId?: string; signedIn: boolean; subject?: string; button?: string; placeholder?: string; onDone?: () => void }) {
  const [email, setEmail] = useState(""), [subject, setSubject] = useState(fixed ?? ""), [message, setMessage] = useState(""), [state, setState] = useState<"idle" | "busy" | "done">("idle"), [error, setError] = useState("");
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (message.trim().length < 10) return setError("Tell us a little more, at least 10 characters.");
    setState("busy");
    const r = await api("/api/support", { kind, reportId, subject, message, ...(signedIn ? {} : { email }) });
    if (r.error) { setError(r.error); setState("idle"); } else { setState("done"); onDone?.(); }
  };
  if (state === "done") return <p role="status" className="rounded-xl bg-wash px-4 py-3 font-semibold text-navy">Sent. We&apos;ll reply by email.</p>;
  return (
    <form onSubmit={send} className="space-y-4">
      {!signedIn && <label className="block font-semibold">Your email<input type="email" required className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>}
      {!fixed && <label className="block font-semibold">Subject<input required minLength={3} maxLength={150} className="field mt-1" value={subject} onChange={(e) => setSubject(e.target.value)} /></label>}
      <label className="block font-semibold">Message<textarea required rows={5} maxLength={3000} className="field mt-1" placeholder={placeholder} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
      {error && <p role="alert" className="font-semibold text-critical">{error}</p>}
      <Button disabled={state === "busy"}>{state === "busy" ? "Sending" : button}</Button>
    </form>
  );
}
