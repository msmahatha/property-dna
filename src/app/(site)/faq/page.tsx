import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "FAQs" };
export default function Page() {
  return (
    <div className="wrap grid gap-x-16 gap-y-10 py-12 sm:py-20 lg:grid-cols-[1fr_1.5fr]">
      <div className="lg:sticky lg:top-28 lg:self-start"><h1 className="text-5xl sm:text-7xl">Questions buyers ask</h1><p className="mt-6 text-lg text-muted">Something else? <Link href="/contact" className="link">Contact us</Link>.</p></div>
      <div className="border-t border-navy">
        <details className="border-b border-line py-5"><summary className="plus text-lg font-medium text-navy">Does this replace a property lawyer?</summary><p className="mt-3 max-w-[60ch] text-lg text-muted">No. We research public records and documents you share. Only a lawyer who has examined the title documents can advise you on title.</p></details>
        <details className="border-b border-line py-5"><summary className="plus text-lg font-medium text-navy">What if you can&apos;t find enough about my property?</summary><p className="mt-3 max-w-[60ch] text-lg text-muted">We tell you, and we don&apos;t sell you the full report. Your property goes to an analyst, and we email you if enough evidence turns up.</p></details>
        <details className="border-b border-line py-5"><summary className="plus text-lg font-medium text-navy">Will I have to pay to see a serious problem?</summary><p className="mt-3 max-w-[60ch] text-lg text-muted">No. Critical and high-severity concerns we know about appear in the free assessment.</p></details>
        <details className="border-b border-line py-5"><summary className="plus text-lg font-medium text-navy">Does an AI decide the score?</summary><p className="mt-3 max-w-[60ch] text-lg text-muted">No. Fixed rules set every score, cost and projection. AI can help read documents and answer questions about your report. It can&apos;t add figures of its own.</p></details>
        <details className="border-b border-line py-5"><summary className="plus text-lg font-medium text-navy">How do you compare prices?</summary><p className="mt-3 max-w-[60ch] text-lg text-muted">We compare rates only when they use the same area definition, and we need at least three. Asking prices and registered sales are kept apart.</p></details>
        <details className="border-b border-line py-5"><summary className="plus text-lg font-medium text-navy">Which languages can I use?</summary><p className="mt-3 max-w-[60ch] text-lg text-muted">The assistant answers questions about your report in English, Hindi and Hinglish. The report itself is in English.</p></details>
        <details className="border-b border-line py-5"><summary className="plus text-lg font-medium text-navy">Can I ask for a correction?</summary><p className="mt-3 max-w-[60ch] text-lg text-muted">Yes. Open My reports and choose Request a correction. An analyst checks it and publishes a new version. The earlier version is kept on record.</p></details>
        <details className="border-b border-line py-5"><summary className="plus text-lg font-medium text-navy">How do I get a refund?</summary><p className="mt-3 max-w-[60ch] text-lg text-muted">Open My reports, find the payment and choose Request a refund. The refund policy explains when one applies.</p></details>
        <details className="border-b border-line py-5"><summary className="plus text-lg font-medium text-navy">Do developers pay you?</summary><p className="mt-3 max-w-[60ch] text-lg text-muted">No. We take no money from developers or brokers.</p></details>
      </div>
    </div>
  );
}
