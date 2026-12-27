/** A house whose floors are the paired bars of a DNA strand. On white the pairs are navy and green, on navy they are white and mint. */
export function LogoMark({ size = 28, className, accent = "#0A7A55" }: { size?: number; className?: string; accent?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" className={className} aria-hidden>
      <path fill="currentColor" d="M14 0 28 9.500H0ZM0 12h16v4H0zM0 18h9v4H0zM0 24h16v4H0z" />
      <path fill={accent} d="M18.500 12H28v4h-9.500zM11.500 18H28v4H11.500zM18.500 24H28v4h-9.500z" />
    </svg>
  );
}
export const Logo = ({ className, accent }: { className?: string; accent?: string }) => (
  <span className={`inline-flex items-center gap-3 text-[1.45rem] leading-none figure ${className ?? "text-navy"}`}><LogoMark accent={accent} />PropertyDNA</span>
);
