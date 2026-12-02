export function CheckInIllustration({ className = 'w-[clamp(140px,34vw,200px)] h-auto' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 160"
      fill="none"
      className={className}
      style={
        {
          '--ill-1': 'var(--qc-primary)',
          '--ill-2': 'var(--qc-accent-text)',
          '--ill-3': 'var(--qc-accent-bg)',
        } as React.CSSProperties
      }
    >
      <circle cx="100" cy="78" r="62" fill="var(--ill-3)" />
      <path
        d="M62 126V72C62 51 79 34 100 34C121 34 138 51 138 72V126"
        fill="var(--qc-surface)"
        stroke="var(--ill-1)"
        strokeWidth="3"
      />
      <rect x="78" y="58" width="44" height="68" rx="6" fill="var(--ill-3)" />
      <rect x="97" y="74" width="6" height="14" rx="2" fill="var(--ill-1)" />
      <rect x="93" y="78" width="14" height="6" rx="2" fill="var(--ill-1)" />
      {/* Welcome mat */}
      <ellipse cx="100" cy="130" rx="34" ry="8" fill="var(--ill-1)" />
      <ellipse cx="100" cy="130" rx="22" ry="4" fill="var(--ill-3)" />
    </svg>
  );
}
