import type { Metadata } from "next";
export const metadata: Metadata = { title: "Refund policy" };
export default function Page() {
  return (
    <div className="wrap prose-page py-14 sm:py-20">
      <h1 className="text-4xl sm:text-6xl">Refund policy</h1>
      <p className="mt-6 rounded-xl bg-[#fdf0dc] px-4 py-3 font-semibold !text-[#7a3a05]">This is a draft for a lawyer to review. It is not final legal text.</p>
      <h2>When you get a full refund</h2><ul><li>We took payment and couldn&apos;t deliver the report.</li><li>You were charged twice for the same property.</li><li>The report is about a different project or phase from the one you confirmed, and we can&apos;t correct it.</li></ul>
      <h2>Before the report is delivered</h2><p>You can cancel and get a full refund until an analyst has started work on it.</p>
      <h2>After the report is delivered</h2><p>We first offer to correct any error. We don&apos;t refund because the findings were unwelcome, or because public records were missing and the report said so.</p>
      <h2>How to ask</h2><p>Open My reports, find the payment and choose Request a refund. Approved refunds go back to the method you paid with. Your bank decides how long that takes. Access to the report ends once the refund is complete.</p>
    </div>
  );
}
