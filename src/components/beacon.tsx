"use client";
import { useEffect } from "react";
export function Beacon({ name }: { name: "landing_viewed" | "sample_viewed" | "pricing_viewed" }) {
  useEffect(() => { fetch("/api/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }), keepalive: true }).catch(() => {}); }, [name]);
  return null;
}
