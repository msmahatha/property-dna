import { Check, OctagonAlert, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { SeverityLabel } from "@/components/tone";
import { SignInForm } from "@/components/sign-in-form";
import { Pay } from "@/components/checkout/pay";
import { viewer } from "@/lib/auth";
import { isPaid } from "@/lib/domain/lifecycle";
import { formatINR, formatShort } from "@/lib/domain/money";
import { AppError, uuid } from "@/lib/http";
import { activeProvider } from "@/lib/payments/provider";
import { completePlan } from "@/lib/services/payments";
import { reportHead } from "@/lib/services/reports";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = uuid.safeParse((await params).id); if (!id.success) notFound();
  const v = await viewer(), h = await reportHead(v, id.data).catch((e) => { if (e instanceof AppError) notFound(); throw e; });
  if (isPaid(h.status)) redirect(`/report/${h.id}`);
  const plan = await completePlan(), provider = activeProvider();
  if (!h.canPurchase || !plan || !provider || h.status === "refunded") redirect(h.status === "refunded" ? "/dashboard" : `/analysis/${h.id}`);
  const pre = h.preliminary!, price = pre.property.totalPrice, warnings = pre.warnings;
  return (
    <div className="wrap py-8 sm:py-10"><h1 className="text-[2.6rem] leading-none sm:text-[3.4rem]">Your report on {h.projectName} is ready to unlock</h1>
      <div className="mt-8 grid items-start gap-x-14 gap-y-10 lg:grid-cols-[1.15fr_1fr]">
        <section className="rounded-lg border border-[#DDE5EE] bg-white p-6 sm:p-9 lg:order-last lg:sticky lg:top-24" data-testid="pay-card">
          <div className="flex items-end justify-between gap-4 border-b border-line pb-5"><div><h2 className="text-2xl">{plan.name}</h2><p className="mt-1 text-muted">{price ? `To check a ${formatShort(price)} decision` : "One payment, no subscription"}</p></div><span className="figure text-6xl leading-[0.85] text-navy">{formatINR(plan.amount_inr)}</span></div>
          {warnings.length > 0 && <a href="#free" className="mt-4 flex items-start gap-2 font-medium text-critical underline decoration-critical/40 underline-offset-4 hover:decoration-critical"><OctagonAlert size={18} className="mt-1 shrink-0" aria-hidden />{warnings.length === 1 ? "We found 1 serious concern. Read it free first." : `We found ${warnings.length} serious concerns. Read them free first.`}</a>}
          {v.user ? <><p className="my-4 text-muted">{provider === "razorpay" ? "Pay by UPI, debit card, credit card or net banking through Razorpay." : "Razorpay takes UPI, cards and net banking once its keys are added."} One payment, no subscription.</p>
            <p className="mb-5 flex gap-3 rounded-md bg-mint-wash px-4 py-3 text-[#075039]"><ShieldCheck size={20} className="mt-0.5 shrink-0" aria-hidden />{provider === "razorpay" ? "Your card, UPI and bank details go to Razorpay. We never see or store them." : "This is demo mode. No money moves, and no payment details are asked for."}</p><Pay reportId={h.id} amount={plan.amount_inr} title={`${plan.name}: ${h.projectName}`} /></>
            : <><p className="my-4">First, tell us where to keep your report. No password needed.</p><SignInForm next={`/checkout/${h.id}`} /></>}
        </section>
        <div className="space-y-10">
          {warnings.length > 0 && <section aria-labelledby="free"><h2 id="free" className="scroll-mt-24 text-3xl">Before you pay anyone, know this</h2><p className="mt-1 text-muted">Serious concerns are free to see. {warnings.length === 1 ? "We found one." : `We found ${warnings.length}.`}</p><ul className="mt-4 border-t border-line">{warnings.map((w) => <li key={w.title} className="border-b border-line py-4"><SeverityLabel severity={w.severity} /><p className="mt-0.5 text-lg font-semibold leading-snug text-navy">{w.title}</p><p className="mt-1 text-muted">{w.description}</p>{w.action && <p className="mt-1 font-medium">{w.action}</p>}</li>)}</ul></section>}
          <section><h2 className="text-3xl">What you unlock</h2><ul className="mt-4 border-t border-line sm:grid sm:grid-cols-2 sm:gap-x-8">{plan.features.map((f) => <li key={f} className="flex items-center gap-3 border-b border-line py-3"><Check size={18} strokeWidth={2.4} className="shrink-0 text-green" aria-hidden />{f}</li>)}</ul></section>
          <p><Link href={`/analysis/${h.id}`} className="link">See your free assessment</Link></p>
        </div>
      </div></div>
  );
}
