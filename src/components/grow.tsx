"use client";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
/** A bar that fills to its true length once, as it comes into view. It never rests part-way, because its length is a figure. */
export function Grow({ className, ...p }: React.ComponentProps<"div">) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const n = el.current!; if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; o.disconnect(); n.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: 900, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }); });
    o.observe(n); return () => o.disconnect();
  }, []);
  return <div ref={el} className={cn("origin-left", className)} {...p} />;
}
