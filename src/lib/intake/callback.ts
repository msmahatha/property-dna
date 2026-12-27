export const CALL_TIMES = ["Morning, 9 to 12", "Afternoon, 12 to 4", "Evening, 4 to 8"] as const;
/** The 10 digits of an Indian mobile number however it was typed, or null. */
export const indianMobile = (raw: string) => { const d = raw.replace(/[^\d+]/g, "").replace(/^(\+?91|0)(?=\d{10}$)/, ""); return /^[6-9]\d{9}$/.test(d) ? d : null; };
