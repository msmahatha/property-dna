/** A whole number that counts up as it appears. The real number is always in the page as text, for screen readers and copying. */
export const Count = ({ to }: { to: number }) => <span className="count" style={{ "--to": to } as React.CSSProperties}><span className="sr-only">{to}</span></span>;
