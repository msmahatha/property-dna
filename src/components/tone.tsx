import { AlertTriangle, CheckCircle2, HelpCircle, OctagonAlert } from "lucide-react";
import type { Tone } from "@/lib/domain/report";
import { SEVERITIES, VERIFICATION, type Severity, type Verification } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

export const TONE = {
  good: { text: "text-good", bg: "bg-good", icon: CheckCircle2, label: "Record found, no concern" }, attention: { text: "text-attention", bg: "bg-attention", icon: AlertTriangle, label: "Requires attention" },
  critical: { text: "text-critical", bg: "bg-critical", icon: OctagonAlert, label: "Material documented concern" }, unknown: { text: "text-muted", bg: "bg-unknown", icon: HelpCircle, label: "Not enough information" },
} satisfies Record<Tone, unknown>;

export function ToneLabel({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  const { icon: Icon, text } = TONE[tone];
  return <span className={cn("inline-flex items-start gap-1.5 font-semibold", text, className)}><Icon size={18} className="mt-[0.2em] shrink-0" aria-hidden />{children}</span>;
}
export const severityTone = (s: Severity): Tone => (s === "critical" || s === "high" ? "critical" : s === "medium" || s === "low" ? "attention" : "unknown");
export const SeverityLabel = ({ severity }: { severity: Severity }) => <ToneLabel tone={severityTone(severity)} className="text-sm">{SEVERITIES[severity]}</ToneLabel>;
export function Verified({ status }: { status: Verification }) {
  const c = status === "verified" ? "border-good/40 text-good" : status === "partially_verified" || status === "conflicting" ? "border-attention/40 text-attention" : "border-line text-muted";
  return <span className={cn("inline-block rounded border bg-white px-1.5 py-0.5 text-xs font-semibold", c)}>{VERIFICATION[status]}</span>;
}
