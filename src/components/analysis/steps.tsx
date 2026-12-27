import { Building2, CheckCheck, ChartScatter, FileSearch, IndianRupee, MapPin, Scale, ScanSearch, X } from "lucide-react";
import type { TraceRow } from "../trace";
export interface Job { step: string; label: string; status: string; detail: string | null }
const i = { size: 19, strokeWidth: 1.75, "aria-hidden": true } as const;
const ICON: Record<string, React.ReactNode> = { identify: <ScanSearch {...i} />, developer: <Building2 {...i} />, registrations: <Scale {...i} />, comparables: <ChartScatter {...i} />, location: <MapPin {...i} />, costs: <IndianRupee {...i} />, preliminary: <CheckCheck {...i} /> };
/** Research steps as they stand in the database. Steps that haven't started are left out. */
export const jobRows = (jobs: Job[]): TraceRow[] => jobs.filter((j) => j.status !== "queued").map((j) => ({ key: j.step, label: j.label, detail: j.detail, icon: j.status === "failed" ? <X {...i} /> : ICON[j.step] ?? <FileSearch {...i} />, state: j.status === "running" ? "running" : j.status === "needs_analyst" ? "attention" : j.status === "failed" ? "failed" : "done" }));
