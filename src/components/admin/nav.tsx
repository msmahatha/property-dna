"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export function AdminNav({ admin }: { admin: boolean }) {
  const p = usePathname(), items = [["Overview", "/admin"], ["Reports", "/admin/reports"], ["Support", "/admin/support"], ...(admin ? [["Orders", "/admin/orders"], ["Users", "/admin/users"], ["Testimonials", "/admin/testimonials"], ["Pricing and scoring", "/admin/settings"], ["Sources", "/admin/sources"], ["Audit log", "/admin/audit"]] : [])];
  return <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col">{items.map(([l, h]) => <Link key={h} href={h} aria-current={(h === "/admin" ? p === h : p.startsWith(h)) ? "page" : undefined} className="shrink-0 rounded-md px-4 py-2 font-semibold text-muted hover:bg-wash hover:text-navy aria-[current=page]:bg-navy aria-[current=page]:text-white">{l}</Link>)}</nav>;
}
