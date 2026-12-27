import type { Metadata } from "next";
import { SupportForm } from "@/components/support-form";
import { currentUser } from "@/lib/auth";
import { env } from "@/lib/env";
export const metadata: Metadata = { title: "Contact" };
export default async function Page() {
  const u = await currentUser();
  return <div className="wrap grid gap-12 py-14 sm:py-20 lg:grid-cols-2"><div><h1 className="text-5xl sm:text-7xl">Talk to us</h1><p className="mt-5 max-w-[48ch] text-lg text-muted">Ask about a report, a payment or your data. Please don&apos;t send ID documents or card details.</p><p className="mt-5">You can also write to <a className="link" href={`mailto:${env().SUPPORT_EMAIL}`}>{env().SUPPORT_EMAIL}</a>.</p></div><div className="rounded-lg border border-[#DDE5EE] bg-white p-6 sm:p-9"><SupportForm signedIn={!!u} /></div></div>;
}
