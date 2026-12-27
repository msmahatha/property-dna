import Link from "next/link";
import { Logo } from "@/components/logo";
import { QuietPage } from "@/components/quiet-page";
import { Button } from "@/components/ui/button";
export default function NotFound() { return <main id="main"><div className="wrap pt-10 text-center"><Link href="/" aria-label="PropertyDNA home" className="inline-block"><Logo /></Link></div><QuietPage><h1 className="text-4xl">We couldn&apos;t find that page</h1><p className="mt-3 max-w-[56ch] text-muted">The link may be wrong, or it may belong to another account. If it&apos;s your report, sign in with the email you used.</p><div className="mt-6 flex gap-3"><Button asChild><Link href="/dashboard">Go to my reports</Link></Button><Button asChild variant="secondary"><Link href="/">Home</Link></Button></div></QuietPage></main>; }
