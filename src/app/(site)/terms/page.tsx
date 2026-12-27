import type { Metadata } from "next";
export const metadata: Metadata = { title: "Terms and conditions" };
export default function Page() {
  return (
    <div className="wrap prose-page py-14 sm:py-20">
      <h1 className="text-4xl sm:text-6xl">Terms and conditions</h1>
      <p className="mt-6 rounded-xl bg-[#fdf0dc] px-4 py-3 font-semibold !text-[#7a3a05]">This is a draft for a lawyer to review. It is not final legal text.</p>
      <h2>What we provide</h2><p>PropertyDNA researches a property you name, using public records, licensed data, analyst research and what you give us. It is information to help you decide. It is not legal, tax, valuation or investment advice.</p>
      <h2>What we don&apos;t promise</h2><p>Records can be late, incomplete or wrong. We state our source and confidence for each finding. We don&apos;t certify title, guarantee a return, or guarantee that a property has no problem.</p>
      <h2>Your part</h2><ul><li>Give accurate details, and confirm the exact project and phase.</li><li>Upload only files you have a right to share.</li><li>Have a property lawyer check the documents before you pay or sign.</li></ul>
      <h2>Payment</h2><p>The full report is a one-time payment for one property, shown before you pay. There is no subscription.</p>
      <h2>Using the report</h2><p>The report is for your own use and that of your advisers and lender. Don&apos;t resell it or publish it as a statement about a developer.</p>
      <h2>Corrections and disputes</h2><p>Tell us if something is wrong and we will check it. The governing law, liability limits and dispute process need to be added by a lawyer.</p>
    </div>
  );
}
