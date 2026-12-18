/** The Printopia mark: a "P" whose bowl holds an ink dot. Source files: docs/brand/. Keep it simple. */
export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <rect width="32" height="32" rx="8" fill="#1460b6" />
      <rect x="9.2" y="6.3" width="4.2" height="18.7" rx="2.1" fill="#fff" />
      <circle cx="17.6" cy="13.6" r="5.3" fill="none" stroke="#fff" strokeWidth="4.2" />
      <circle cx="17.6" cy="13.6" r="1.5" fill="#5fd0ff" />
    </svg>
  );
}
