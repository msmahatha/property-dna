"use client";
import { useEffect, useRef } from "react";
import type { Tone } from "@/lib/domain/report";

/** One cross-bar. "on" is a step that is done, a tone is a result, and null is still empty. */
export type Rung = Tone | "on" | null;
export type StrandHandle = { push: (force: number) => void };

const PALETTE = {
  light: { a: ["#0B2B5C", "#1259C3", "#B4CDEC"], b: ["#086344", "#13A374", "#B5E0CF"], left: "#1259C3", right: "#13A374", empty: "#C3D0DE", good: "#13A374", attention: "#D98212", critical: "#D2382F", unknown: "#C3D0DE" },
  dark: { a: ["#A9CCFF", "#5B9BF5", "#234A85"], b: ["#A6F0D0", "#3FCB97", "#17584F"], left: "#7DB2FA", right: "#5FD6A8", empty: "#34568A", good: "#5FD6A8", attention: "#FFB84D", critical: "#FF7A6B", unknown: "#34568A" },
} as const;
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ramp = (c: readonly string[]) => { const [hi, mid, lo] = c.map(rgb); return Array.from({ length: 33 }, (_, i) => { const t = i / 16 - 1, [x, y, k] = t > 0 ? [mid, hi, t * 0.55] : [mid, lo, -t]; return `rgb(${x.map((v, j) => Math.round(v + (y[j] - v) * k)).join()})`; }); };
/** Real DNA has one wide groove and one narrow one, so the ribbons sit off-centre from each other. */
const GROOVE = 2.35;

/**
 * The double helix that stands for a property. Each cross-bar is one real thing: a question, or a check.
 * `at` places the bars to line up with columns below, so a narrow strand, which has none, spaces them evenly.
 * With `every`, the first bar is repeated at that spacing for as long as the strand runs.
 * It turns when it appears or is pushed, then comes to rest. It keeps turning only while work is under way.
 */
export function Strand({ rungs, vertical, dark, amp, wave = 330, width = 13, at, turning, every, handle, className }: { rungs: Rung[]; vertical?: boolean; dark?: boolean; amp?: number; wave?: number; width?: number; at?: number[]; turning?: boolean; every?: number; handle?: React.RefObject<StrandHandle | null>; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), props = useRef({ rungs, at, turning }), wake = useRef<() => void>(() => {});
  props.current = { rungs, at, turning };
  useEffect(() => {
    const el = canvas.current!, g = el.getContext("2d")!, p = PALETTE[dark ? "dark" : "light"], A = ramp(p.a), B = ramp(p.b);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let phase = 0.6, speed = still ? 0 : 0.055, frame = 0, seen = true, W = 0, H = 0, last = 0;
    const lit = new Map<number, number>();
    const draw = () => {
      const { rungs: all, at: spots } = props.current, L = vertical ? H : W, r = every ? Array.from({ length: Math.round(L / every) }, () => all[0]) : all, mid = (vertical ? W : H) / 2, R = amp ?? mid - width, step = 5, k = (Math.PI * 2) / wave;
      g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = "round";
      const pt = (s: number, off: number): [number, number, number] => { const f = s * k + phase + off, y = mid + Math.sin(f) * R, z = Math.cos(f); return vertical ? [y, s, z] : [s, y, z]; };
      const ribbon = (off: number, c: string[], front: boolean) => { for (let s = -step; s < L + step; s += step) { const a = pt(s, off), b = pt(s + step, off), z = (a[2] + b[2]) / 2; if (z >= 0 !== front) continue; g.strokeStyle = c[Math.round((z + 1) * 16)]; g.lineWidth = width * (0.72 + 0.28 * z); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } };
      ribbon(0, A, false); ribbon(GROOVE, B, false);
      let busy = false;
      r.forEach((v, i) => {
        const s = ((L > 640 ? spots?.[i] : undefined) ?? (i + 0.5) / r.length) * L, a = pt(s, 0), b = pt(s, GROOVE), was = lit.get(i) ?? (still ? 1 : 0), goal = v && v !== "unknown" ? 1 : 0, now = Math.abs(goal - was) < 0.01 ? goal : was + (goal - was) * (still ? 1 : 0.12);
        lit.set(i, now); if (now !== goal) busy = true;
        g.lineWidth = width * 0.22; g.strokeStyle = p.empty; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
        if (now < 0.02) return;
        const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], c1 = v === "on" || !v ? p.left : p[v], c2 = v === "on" || !v ? p.right : p[v];
        g.lineWidth = width * 0.62;
        for (const [q, c] of [[a, c1], [b, c2]] as const) { g.strokeStyle = c; g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + (m[0] - q[0]) * now, q[1] + (m[1] - q[1]) * now); g.stroke(); }
      });
      ribbon(0, A, true); ribbon(GROOVE, B, true);
      return busy;
    };
    const loop = (t: number) => {
      const dt = Math.min(2.5, last ? (t - last) / 16.7 : 1); last = t; frame = 0;
      const floor = props.current.turning && !still ? 0.028 : 0; speed = speed < floor ? floor : Math.max(floor, speed * Math.pow(0.982, dt)); if (speed < 0.0004) speed = 0;
      phase -= speed * dt; const busy = draw();
      if (seen && (speed || busy)) frame = requestAnimationFrame(loop); else last = 0;
    };
    const go = () => { if (!frame && seen) frame = requestAnimationFrame(loop); };
    wake.current = go;
    if (handle) handle.current = { push: (f) => { if (still) return; speed = Math.min(0.09, speed + f); go(); } };
    // Scrolling past turns it, as if the page were threaded on it.
    let top = window.scrollY; const scroll = () => { const d = window.scrollY - top; top = window.scrollY; if (!still && seen) { phase -= d * 0.0045; go(); } }; window.addEventListener("scroll", scroll, { passive: true });
    const size = new ResizeObserver(() => { W = el.clientWidth; H = el.clientHeight; el.width = W * devicePixelRatio; el.height = H * devicePixelRatio; draw(); go(); }); size.observe(el);
    const view = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) go(); }); view.observe(el);
    return () => { cancelAnimationFrame(frame); size.disconnect(); view.disconnect(); window.removeEventListener("scroll", scroll); };
  }, [vertical, dark, amp, wave, width, every, handle]);
  useEffect(() => { wake.current(); }, [rungs, at, turning]);
  return <canvas ref={canvas} aria-hidden className={className} />;
}
