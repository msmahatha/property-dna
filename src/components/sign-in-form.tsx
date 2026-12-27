"use client";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/utils";
import { Button } from "./ui/button";
export function SignInForm({ next }: { next: string }) {
  const [email, setEmail] = useState(""), [code, setCode] = useState(""), [sent, setSent] = useState(false), [demo, setDemo] = useState<string | null>(null), [terms, setTerms] = useState(false), [error, setError] = useState(""), [busy, setBusy] = useState(false);
  const request = async (e?: React.FormEvent) => {
    e?.preventDefault(); setBusy(true); setError("");
    const r = await api<{ demoCode?: string }>("/api/auth/request", { email }); setBusy(false);
    if (r.error) return setError(r.code === "invalid" ? "Enter a valid email address." : r.error);
    setSent(true); setCode(""); setDemo(r.data?.demoCode ?? null);
  };
  const verify = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (!/^\d{6}$/.test(code.trim())) return setError("Enter the 6-digit code.");
    setBusy(true);
    const r = await api<{ staff: boolean }>("/api/auth/verify", { email, code: code.trim(), acceptTerms: terms });
    if (r.error) { setBusy(false); return setError(r.error); }
    window.location.assign(next === "/dashboard" && r.data?.staff ? "/admin" : next);
  };
  return sent ? (
    <form onSubmit={verify} className="space-y-5" noValidate>
      <p className="text-muted">We sent a 6-digit code to <strong className="text-ink">{email}</strong>. It works for 10 minutes.</p>
      {demo && <p className="rounded-xl bg-[#fdf0dc] px-4 py-3 text-[#7a3a05]" data-testid="demo-code">Demo mode doesn&apos;t send email. Your code is <strong className="tabular-nums">{demo}</strong>.</p>}
      <label className="block font-semibold">Code<input autoFocus className="field mt-1 text-xl tracking-[0.3em]" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} /></label>
      <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-blue" checked={terms} onChange={(e) => setTerms(e.target.checked)} /><span>I accept the <Link className="link" href="/terms" target="_blank">terms</Link> and <Link className="link" href="/privacy" target="_blank">privacy policy</Link>. You only need to do this once.</span></label>
      {error && <p role="alert" className="font-semibold text-critical">{error}</p>}
      <Button size="lg" className="w-full" disabled={busy}>{busy ? "Checking" : "Sign in"}</Button>
      <div className="flex justify-between"><button type="button" className="link" onClick={() => { setSent(false); setError(""); }}>Change email</button><button type="button" className="link" disabled={busy} onClick={() => request()}>Send a new code</button></div>
    </form>
  ) : (
    <form onSubmit={request} className="space-y-5" noValidate>
      <label className="block font-semibold">Email<input type="email" autoComplete="email" className="field mt-1" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      {error && <p role="alert" className="font-semibold text-critical">{error}</p>}
      <Button size="lg" className="w-full" disabled={busy || !email}>{busy ? "Sending" : "Email me a code"}</Button>
    </form>
  );
}
