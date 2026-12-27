"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const PRESS = "a[href], button:not(:disabled), summary, select, label:has(input[type=checkbox])", TYPE = "input:not([type=checkbox]), textarea";
/**
 * What the mouse does beyond the arrow, which is always left in place: a fine ring that trails it and opens over
 * anything that can be pressed, and a soft light on dark panels.
 * Only for a real mouse, never for touch, and never when someone has asked for less motion. Everything stops when the mouse does.
 */
export function Pointer() {
  const ring = useRef<HTMLDivElement>(null), off = usePathname().startsWith("/admin");
  useEffect(() => {
    const el = ring.current;
    if (off || !el || !window.matchMedia("(hover: hover) and (pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let x = 0, y = 0, cx = 0, cy = 0, frame = 0, met = false;
    const step = () => { cx += (x - cx) * 0.2; cy += (y - cy) * 0.2; el.style.translate = `${cx}px ${cy}px`; frame = Math.abs(x - cx) + Math.abs(y - cy) > 0.2 ? requestAnimationFrame(step) : 0; };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      x = e.clientX; y = e.clientY; if (!met) { met = true; cx = x; cy = y; }
      const t = e.target instanceof Element ? e.target : null, stage = t?.closest<HTMLElement>(".stage");
      el.dataset.mode = t?.closest(TYPE) ? "type" : t?.closest(PRESS) ? "press" : "idle";
      el.dataset.dark = String(!!t?.closest(".stage, .on-navy:not(.street), .bg-navy, .bg-green, .bg-deep"));
      if (stage) { const b = stage.getBoundingClientRect(); stage.style.setProperty("--lx", `${x - b.left}px`); stage.style.setProperty("--ly", `${y - b.top}px`); }
      if (!frame) frame = requestAnimationFrame(step);
    };
    // The page can move under a mouse that is standing still.
    let queued = 0; const scroll = () => { if (!met || queued) return; queued = requestAnimationFrame(() => { queued = 0; const t = document.elementFromPoint(x, y); el.dataset.mode = t?.closest(TYPE) ? "type" : t?.closest(PRESS) ? "press" : "idle"; el.dataset.dark = String(!!t?.closest(".stage, .on-navy:not(.street), .bg-navy, .bg-green, .bg-deep")); }); };
    const leave = () => { el.dataset.mode = "gone"; met = false; }, down = () => { el.dataset.down = "true"; }, up = () => { el.dataset.down = "false"; };
    window.addEventListener("pointermove", move, { passive: true }); window.addEventListener("scroll", scroll, { passive: true }); document.documentElement.addEventListener("mouseleave", leave); window.addEventListener("pointerdown", down); window.addEventListener("pointerup", up);
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(queued); window.removeEventListener("scroll", scroll); window.removeEventListener("pointermove", move); document.documentElement.removeEventListener("mouseleave", leave); window.removeEventListener("pointerdown", down); window.removeEventListener("pointerup", up); };
  }, [off]);
  return <div ref={ring} aria-hidden data-mode="gone" className="ring-cursor" />;
}
