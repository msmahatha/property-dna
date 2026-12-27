import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/sign-in-form";
import { QuietPage } from "@/components/quiet-page";
import { currentUser } from "@/lib/auth";
export const metadata: Metadata = { title: "Sign in" };
/** Only paths on this site, so a crafted link can't send people elsewhere after signing in. */
const safe = (n?: string) => (n && /^\/(?![/\\])[\w\-/?=&]*$/.test(n) ? n : "/dashboard");
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safe((await searchParams).next);
  if (await currentUser()) redirect(next);
  return <QuietPage><h1 className="text-4xl sm:text-5xl">Sign in</h1><p className="mb-8 mt-3 text-muted">{next.startsWith("/checkout") ? "Your assessment is saved. Sign in so the report is kept in your account." : "No password. We'll email you a code."}</p><SignInForm next={next} /></QuietPage>;
}
