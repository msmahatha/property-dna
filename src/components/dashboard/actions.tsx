"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/utils";
import { SupportForm } from "../support-form";
import { Button } from "../ui/button";
import { Dialog } from "../ui/dialog";
const Err = ({ e }: { e: string }) => (e ? <p role="alert" className="font-semibold text-critical">{e}</p> : null);

export function CorrectionButton({ reportId, name }: { reportId: string; name: string }) {
  const r = useRouter();
  return <Dialog trigger={<button className="link">Request a correction</button>} title="Request a correction" description={`Tell us what looks wrong in the report on ${name}. An analyst will check it and publish a new version.`}><SupportForm kind="correction" reportId={reportId} signedIn subject={`Correction: ${name}`.slice(0, 150)} button="Request correction" placeholder="Which finding is wrong, and how do you know?" onDone={() => r.refresh()} /></Dialog>;
}
export function RefundButton({ orderId }: { orderId: string }) {
  const [reason, setReason] = useState(""), [e, setE] = useState(""), [open, setOpen] = useState(false), r = useRouter();
  const go = async (ev: React.FormEvent) => { ev.preventDefault(); const x = await api("/api/refunds", { orderId, reason }); if (x.error) setE(x.code === "invalid" ? "Tell us why in a few words." : x.error); else { setOpen(false); r.refresh(); } };
  return <Dialog open={open} onOpenChange={setOpen} trigger={<button className="link">Request a refund</button>} title="Request a refund" description="We'll review this against the refund policy. If it's approved, you lose access to the report."><form onSubmit={go} className="space-y-4"><label className="block font-semibold">Why do you want a refund?<textarea rows={4} className="field mt-1" value={reason} onChange={(x) => setReason(x.target.value)} /></label><Err e={e} /><Button>Request refund</Button></form></Dialog>;
}
export function TestimonialButton({ reportId, city }: { reportId: string; city: string }) {
  const [f, setF] = useState({ name: "", city, body: "", benefit: "" }), [consent, setConsent] = useState(false), [e, setE] = useState(""), [done, setDone] = useState(false);
  const go = async (ev: React.FormEvent) => { ev.preventDefault(); if (f.body.trim().length < 20) return setE("Write at least 20 characters."); const x = await api("/api/testimonials", { reportId, ...f, consent }); if (x.error) setE(x.error); else setDone(true); };
  const inp = (k: keyof typeof f, l: string) => <label className="block font-semibold">{l}<input className="field mt-1" value={f[k]} onChange={(x) => setF({ ...f, [k]: x.target.value })} /></label>;
  return <Dialog trigger={<button className="link">Share your experience</button>} title="Share your experience" description="We publish it only after we've checked it, and only with your permission.">{done ? <p role="status" className="font-semibold">Thank you. We&apos;ll review it before it appears.</p> : <form onSubmit={go} className="space-y-4">{inp("name", "Name to show")}{inp("city", "City")}<label className="block font-semibold">What did the report help you do?<textarea rows={4} className="field mt-1" value={f.body} onChange={(x) => setF({ ...f, body: x.target.value })} /></label>{inp("benefit", "Money saved, if you can document it (optional)")}<label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-5 w-5 accent-blue" checked={consent} onChange={(x) => setConsent(x.target.checked)} /><span>You can publish this with my name and city.</span></label><Err e={e} /><Button disabled={!consent}>Send for review</Button></form>}</Dialog>;
}
export function ProfileForm({ initial }: { initial: { fullName: string; city: string; marketing: boolean } }) {
  const [f, setF] = useState(initial), [m, setM] = useState("");
  const go = async (e: React.FormEvent) => { e.preventDefault(); const r = await api("/api/profile", f); setM(r.error ?? "Saved"); };
  return <form onSubmit={go} className="grid gap-4 sm:grid-cols-2"><label className="block font-semibold">Name<input className="field mt-1" maxLength={100} autoComplete="name" value={f.fullName} onChange={(e) => setF({ ...f, fullName: e.target.value })} /></label><label className="block font-semibold">City<input className="field mt-1" maxLength={60} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></label><label className="flex items-start gap-3 sm:col-span-2"><input type="checkbox" className="mt-1 h-5 w-5 accent-blue" checked={f.marketing} onChange={(e) => setF({ ...f, marketing: e.target.checked })} /><span>Email me about new features. You can turn this off at any time.</span></label><div className="flex items-center gap-4"><Button>Save</Button><span role="status">{m}</span></div></form>;
}
export function DeleteAccount({ requested }: { requested: boolean }) {
  const r = useRouter();
  return requested ? <p className="font-semibold">Deletion requested. We&apos;ll email you when it&apos;s done.</p> : <Dialog trigger={<Button variant="secondary">Request account deletion</Button>} title="Delete your account and data" description="This removes your conversations, files and reports, and you can't undo it. We keep payment records without your name, because tax law requires them."><SupportForm kind="deletion" signedIn subject="Account deletion" button="Request deletion" placeholder="Please delete my account and data." onDone={() => r.refresh()} /></Dialog>;
}
