import type { Metadata } from "next";
import { AnalyseChat } from "@/components/chat/analyse-chat";
import { SiteHeader } from "@/components/site-header";
import { currentUser, isStaff } from "@/lib/auth";
import { demoSamples } from "@/lib/demo/fixtures";
import { voices } from "@/lib/services/voices";
import { isDemo } from "@/lib/env";
import { ViewTransition } from "react";
export const metadata: Metadata = { title: "Analyse a property" };
export default async function Page() {
  const u = await currentUser();
  return <><SiteHeader user={u && { email: u.email, staff: isStaff(u) }} /><main id="main"><ViewTransition default="none" enter="page-in" exit="page-out"><div><AnalyseChat voices={await voices()} isDemo={isDemo()} samples={isDemo() ? demoSamples() : []} /></div></ViewTransition></main></>;
}
