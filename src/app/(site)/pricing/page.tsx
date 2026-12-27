import type { Metadata } from "next";
import { Beacon } from "@/components/beacon";
import { Pricing } from "@/components/pricing";
export const metadata: Metadata = { title: "Pricing" };
export default function Page() {
  return <div className="edge py-12 sm:py-16"><div className="px-2 sm:px-3"><Beacon name="pricing_viewed" /><h1 className="max-w-3xl text-5xl sm:text-7xl lg:text-8xl">One property. One payment.</h1><p className="mb-10 mt-5 max-w-[60ch] text-lg text-muted">The free assessment shows how much we can evidence about your property. If there isn&apos;t enough, we won&apos;t offer you the paid report.</p></div><Pricing /></div>;
}
