import type { Metadata } from "next";
export const metadata: Metadata = { title: "Privacy policy" };
export default function Page() {
  return (
    <div className="wrap prose-page py-14 sm:py-20">
      <h1 className="text-4xl sm:text-6xl">Privacy policy</h1>
      <p className="mt-6 rounded-xl bg-[#fdf0dc] px-4 py-3 font-semibold !text-[#7a3a05]">This is a draft for a lawyer to review. It is not final legal text.</p>
      <h2>What we collect</h2><ul><li>Your email address, when you sign in.</li><li>What you tell us about the property, and any files you add.</li><li>Payment references. Razorpay handles your card, UPI or bank details, and we never see them.</li><li>Counts of visits and steps completed, with no name, address or document attached.</li></ul>
      <h2>Why we use it</h2><p>We use it to research your property, give you your report, take payment, reply to you and meet legal duties. We don&apos;t sell it or share it with developers, brokers or lenders.</p>
      <h2>Who else handles it</h2><p>Our hosting, database, email and payment providers process it for us. If AI document reading is switched on, the text of files you upload is sent to our AI provider for that purpose only.</p>
      <h2>How long we keep it</h2><ul><li>Conversations started without signing in are deleted after 30 days without activity.</li><li>Reports stay in your account until you ask us to delete them.</li><li>Payment records are kept for as long as tax law requires.</li></ul>
      <h2>Your choices</h2><p>You can see, correct or delete your information from My reports, withdraw consent, or raise a complaint. This policy is meant to follow the Digital Personal Data Protection Act, 2023 and its rules. A lawyer still has to confirm that, and to name a grievance contact here.</p>
      <h2>Cookies</h2><p>We use two cookies, one to keep you signed in and one to remember your unfinished conversation. We use no advertising or tracking cookies.</p>
    </div>
  );
}
