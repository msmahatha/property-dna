"use client";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronDown, FileText, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, cn } from "@/lib/utils";
import { Logo } from "./logo";

const NAV = [["How it works", "/how-it-works"], ["Sample report", "/sample-report"], ["Pricing", "/pricing"], ["FAQs", "/faq"]] as const;
type User = { email: string; staff: boolean };
const signOut = async () => { await api("/api/auth/sign-out", {}); window.location.href = "/"; };
const pill = "inline-flex min-h-11 items-center rounded-md px-5 font-medium transition-colors";

/** One highlight that glides to the link being pointed at, and rests on the current page. */
function Links({ path }: { path: string }) {
  const [over, setOver] = useState<string | null>(null), still = useReducedMotion(), at = over ?? path;
  return (
    <nav aria-label="Main" className="hidden lg:block" onMouseLeave={() => setOver(null)}><ul className="flex">{NAV.map(([label, href]) => (
      <li key={href}><Link href={href} onMouseEnter={() => setOver(href)} onFocus={() => setOver(href)} onBlur={() => setOver(null)} aria-current={path === href ? "page" : undefined} className={cn("relative isolate inline-flex min-h-11 items-center rounded-md px-4 font-medium transition-colors xl:px-5", at === href ? "text-white" : "text-[#C6D8F0]")}>
        {at === href && <motion.span layoutId="nav-highlight" className="absolute inset-0 -z-10 rounded-md bg-white/14" transition={still ? { duration: 0 } : { type: "spring", stiffness: 420, damping: 36 }} />}{label}
      </Link></li>))}</ul></nav>
  );
}

function Account({ user }: { user: User }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", away); return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  const row = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left font-medium text-ink hover:bg-wash", close = () => setOpen(false);
  return (
    <div ref={box} className="relative" onKeyDown={(e) => { if (e.key === "Escape") { close(); button.current?.focus(); } }}>
      <button ref={button} aria-expanded={open} aria-controls="account" aria-label="Your account" onClick={() => setOpen(!open)} className="flex min-h-11 items-center gap-1.5 rounded-md pl-1 pr-2.5 text-white hover:bg-white/14"><span aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-mint font-semibold uppercase text-navy">{user.email[0]}</span><ChevronDown size={17} aria-hidden className={cn("transition-transform", open && "rotate-180")} /></button>
      {open && <div id="account" className="absolute right-0 top-[calc(100%+0.75rem)] w-64 rounded-lg border border-line bg-white p-2 shadow-sheet">
        <p className="truncate border-b border-line px-3 pb-2.5 pt-1.5 text-sm text-muted">{user.email}</p>
        <div className="pt-1.5"><Link href="/dashboard" onClick={close} className={row}><FileText size={18} className="text-green" aria-hidden />My reports</Link>
          {user.staff && <Link href="/admin" onClick={close} className={row}><ShieldCheck size={18} className="text-green" aria-hidden />Admin</Link>}
          <button onClick={signOut} className={row}><LogOut size={18} className="text-green" aria-hidden />Sign out</button></div></div>}
    </div>
  );
}

export function SiteHeader({ user }: { user: User | null }) {
  const [open, setOpen] = useState(false), path = usePathname(), onTool = path === "/" || path === "/analyse";
  useEffect(() => setOpen(false), [path]);
  const line = "h-0.5 w-5 rounded-full bg-white transition-transform duration-200", big = "block w-full py-2.5 text-left text-xl font-medium text-white";
  return (
    <header className="site-header sticky top-0 z-40 bg-page pt-3 print:hidden" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <div className="mx-auto w-full max-w-[1200px] px-3 sm:px-5">
        <div className={cn("on-navy bg-navy text-white shadow-[0_12px_28px_-20px_rgb(10_38_80/0.7)]", "rounded-xl")}>
          <div className="flex h-[3.75rem] items-center justify-between gap-4 pl-5 pr-2 lg:grid lg:grid-cols-[1fr_auto_1fr]">
            <Link href="/" aria-label="PropertyDNA home" className="flex items-center"><Logo className="text-white" accent="#5FD6A8" /></Link>
            <Links path={path} />
            <div className="hidden items-center justify-end gap-2 lg:flex">
              {user ? <Account user={user} /> : <Link href="/sign-in" className={cn(pill, onTool ? "bg-white text-navy hover:bg-[#dfeaf7]" : "text-white hover:bg-white/14")}>Sign in</Link>}
              {!onTool && <Link href="/analyse" className={cn(pill, "bg-mint text-navy hover:bg-[#86E4BF]")}>Analyse property</Link>}
            </div>
            <button className="grid h-11 w-11 place-items-center rounded-md bg-white/14 lg:hidden" aria-expanded={open} aria-controls="menu" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}><span className="flex flex-col gap-1.5"><span className={cn(line, open && "translate-y-1 rotate-45")} /><span className={cn(line, open && "-translate-y-1 -rotate-45")} /></span></button>
          </div>
          {open && <nav id="menu" aria-label="Mobile" className="px-5 pb-5 pt-1 lg:hidden">
            {NAV.map(([label, href]) => <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={path === href ? "page" : undefined} className={cn(big, "aria-[current=page]:text-mint")}>{label}</Link>)}
            <div className="my-2 border-t border-white/20" />
            {user ? <><Link href="/dashboard" onClick={() => setOpen(false)} className={big}>My reports</Link>{user.staff && <Link href="/admin" onClick={() => setOpen(false)} className={big}>Admin</Link>}<button onClick={signOut} className={big}>Sign out</button></> : <Link href="/sign-in" onClick={() => setOpen(false)} className={big}>Sign in</Link>}
            <Link href="/analyse" onClick={() => setOpen(false)} className={cn(pill, "mt-3 min-h-13 w-full justify-center bg-mint text-lg text-navy")}>Analyse property</Link>
          </nav>}
        </div>
      </div>
    </header>
  );
}
