import { env, isDemo } from "./env";

export const emailConfigured = () => !!env().RESEND_API_KEY;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Sends through Resend. Without a key, demo mode prints to the server log and production reports failure. */
export async function sendEmail(to: string, subject: string, lines: string[], link?: { label: string; href: string }): Promise<boolean> {
  if (!emailConfigured()) {
    if (isDemo()) console.log(`\n[email not sent, no provider] to=${to}\n  ${subject}\n  ${lines.join("\n  ")}${link ? `\n  ${link.href}` : ""}\n`);
    return false;
  }
  const html = `<div style="font-family:Schibsted Grotesk,Arial,sans-serif;color:#0F172A;max-width:520px"><p style="font-weight:700;color:#0A2F6B">PropertyDNA</p>${lines.map((l) => `<p style="line-height:1.6">${esc(l)}</p>`).join("")}${link ? `<p><a href="${esc(link.href)}" style="background:#0A7A55;color:#fff;padding:12px 18px;border-radius:6px;text-decoration:none">${esc(link.label)}</a></p>` : ""}</div>`;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { Authorization: `Bearer ${env().RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env().EMAIL_FROM, to: [to], subject, html, text: [...lines, link?.href].filter(Boolean).join("\n\n") }), signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) console.error("email failed", r.status, await r.text());
    return r.ok;
  } catch (e) { console.error("email failed", e); return false; }
}
