"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/utils";
import { formatINR } from "@/lib/domain/money";
import { Button } from "../ui/button";
interface Order { orderId: string; provider: string; providerOrderId: string; amountInr: number; keyId: string | null; email: string }
interface RzResponse { razorpay_payment_id: string; razorpay_signature: string }
declare global { interface Window { Razorpay?: new (o: Record<string, unknown>) => { open(): void; on(e: string, f: (r: { error: { description: string } }) => void): void } } }
const loadRazorpay = () => new Promise<boolean>((ok) => { if (window.Razorpay) return ok(true); const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = () => ok(true); s.onerror = () => ok(false); document.body.append(s); });

export function Pay({ reportId, amount, title }: { reportId: string; amount: number; title: string }) {
  const [order, setOrder] = useState<Order | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [failed, setFailed] = useState(false), [agree, setAgree] = useState(false), box = useRef<HTMLInputElement>(null);
  // On a slow phone the box can be ticked before the page is interactive. Pick that up.
  useEffect(() => { if (box.current?.checked) setAgree(true); }, []);
  const done = (id: string) => window.location.assign(`/report/${id}?paid=1`);
  const verify = async (o: Order, r: RzResponse) => {
    setBusy(true); setError("");
    const v = await api<{ reportId: string }>("/api/payments/verify", { orderId: o.orderId, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature });
    if (v.data) done(v.data.reportId); else { setBusy(false); setError(`${v.error} Your report opens by itself once Razorpay confirms the payment. Check My reports in a few minutes.`); }
  };
  const begin = async () => {
    setBusy(true); setError(""); setFailed(false);
    const r = await api<Order>("/api/checkout", { reportId });
    if (!r.data) { setBusy(false); return setError(r.error!); }
    const o = r.data; setOrder(o);
    if (o.provider === "simulated") return setBusy(false);
    if (!(await loadRazorpay())) { setBusy(false); return setError("The payment window couldn't load. Check your connection, turn off any blocker for this page, and try again."); }
    const rz = new window.Razorpay!({ key: o.keyId, order_id: o.providerOrderId, amount: o.amountInr * 100, currency: "INR", name: "PropertyDNA", description: title, prefill: { email: o.email }, theme: { color: "#0A2F6B" }, handler: (x: RzResponse) => verify(o, x), modal: { ondismiss: () => setBusy(false) } });
    rz.on("payment.failed", (x) => { setFailed(true); setError(x.error.description); }); rz.open();
  };
  const simulate = async (outcome: "success" | "failure") => {
    setBusy(true); setError("");
    const r = await api<{ reportId: string; failed?: boolean }>("/api/payments/simulate", { orderId: order!.orderId, outcome });
    if (r.data && !r.data.failed) return done(r.data.reportId);
    setBusy(false); setFailed(true); setError(r.error ?? "The payment failed. You have not been charged.");
  };
  if (order?.provider === "simulated") return (
    <div className="rounded-xl border-2 border-dashed border-attention p-5"><h3 className="text-lg">Simulated payment</h3><p className="mt-1 text-muted">This is demo mode, so no money moves. Choose how the payment should end.</p>
      {error && <p role="alert" className="mt-3 font-semibold text-critical">{error}</p>}
      <div className="mt-4 flex flex-wrap gap-3"><Button disabled={busy} onClick={() => simulate("success")}>{failed ? "Retry, payment succeeds" : "Payment succeeds"}</Button><Button variant="secondary" disabled={busy} onClick={() => simulate("failure")}>Payment fails</Button></div></div>);
  return (
    <div><label className="flex items-start gap-3"><input ref={box} type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-blue" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I accept the <Link className="link" href="/terms" target="_blank">terms</Link> and <Link className="link" href="/refund" target="_blank">refund policy</Link>. I understand this report is research and doesn&apos;t establish legal title.</span></label>
      {error && <p role="alert" className="mt-4 font-semibold text-critical">{error}</p>}
      <Button size="lg" className="mt-5 w-full" disabled={!agree || busy} onClick={begin}>{busy ? "Opening payment" : failed ? "Try payment again" : `Pay ${formatINR(amount)}`}</Button></div>);
}
