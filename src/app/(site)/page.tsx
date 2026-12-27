import { AnalyseChat } from "@/components/chat/analyse-chat";
import { Beacon } from "@/components/beacon";
import { demoSamples } from "@/lib/demo/fixtures";
import { voices } from "@/lib/services/voices";
import { isDemo } from "@/lib/env";
/** The home page is the product: the conversation starts here. */
export default async function Home() {
  return <><Beacon name="landing_viewed" /><AnalyseChat voices={await voices()} isDemo={isDemo()} samples={isDemo() ? demoSamples() : []} /></>;
}
