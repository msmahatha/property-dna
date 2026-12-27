export const REPORT_STATUSES = {
  draft: "Draft", submitted: "Submitted", research_in_progress: "Research in progress", preliminary_ready: "Preliminary assessment ready",
  awaiting_payment: "Awaiting payment", payment_confirmed: "Payment confirmed", detailed_research: "Detailed research",
  analyst_review: "Analyst review", completed: "Completed", delivered: "Delivered", correction_requested: "Correction requested", refunded: "Refunded",
} as const;
export type ReportStatus = keyof typeof REPORT_STATUSES;

const NEXT: Record<ReportStatus, ReportStatus[]> = {
  draft: ["submitted"], submitted: ["research_in_progress"], research_in_progress: ["preliminary_ready"],
  preliminary_ready: ["awaiting_payment", "research_in_progress"], awaiting_payment: ["payment_confirmed", "preliminary_ready"],
  payment_confirmed: ["detailed_research", "refunded"], detailed_research: ["analyst_review", "refunded"],
  analyst_review: ["completed", "detailed_research", "refunded"], completed: ["delivered", "refunded"],
  delivered: ["correction_requested", "refunded"], correction_requested: ["analyst_review", "refunded"], refunded: [],
};
/** Sample reports in demo mode may skip analyst review, because their content is a fixed fictional data set. */
export function canTransition(from: ReportStatus, to: ReportStatus, demoSample = false): boolean {
  return NEXT[from].includes(to) || (demoSample && from === "detailed_research" && to === "completed");
}
export const isPaid = (s: ReportStatus) => ["payment_confirmed", "detailed_research", "analyst_review", "completed", "delivered", "correction_requested"].includes(s);
