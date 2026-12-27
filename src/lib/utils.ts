import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...c: ClassValue[]) => twMerge(clsx(c));
export const formatDate = (d: string | Date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }).format(new Date(d));
export const formatDateTime = (d: string | Date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(d));

/** JSON fetch for client components. Always resolves to data or a message fit to show. */
export async function api<T>(url: string, body?: unknown, method = "POST"): Promise<{ data?: T; error?: string; code?: string }> {
  try {
    const r = await fetch(url, body === undefined && method === "POST" ? { method: "GET" } : { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const d = r.status === 204 ? {} : await r.json();
    return r.ok ? { data: d as T } : { error: d.error ?? "Something went wrong. Try again.", code: d.code };
  } catch { return { error: "We couldn't reach the server. Check your connection and try again.", code: "network" }; }
}
