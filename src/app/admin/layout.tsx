import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/nav";
import { SiteHeader } from "@/components/site-header";
import { isAdmin, requireStaff } from "@/lib/auth";
export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff();
  return <><SiteHeader user={{ email: u.email, staff: true }} /><div className="mx-auto grid max-w-[1400px] gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[200px_1fr]"><aside className="min-w-0"><AdminNav admin={isAdmin(u)} /><p className="mt-4 hidden break-words text-sm text-muted lg:block">Signed in as {u.email}</p></aside><main id="main" className="min-w-0">{children}</main></div></>;
}
