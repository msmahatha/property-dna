import { currentUser, isStaff } from "@/lib/auth";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return <><SiteHeader user={u && { email: u.email, staff: isStaff(u) }} /><main id="main" className="min-h-[60vh]">{children}</main><SiteFooter /></>;
}
