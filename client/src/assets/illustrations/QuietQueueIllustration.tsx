export function QuietQueueIllustration({ className = 'w-[clamp(140px,34vw,200px)] h-auto' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 140"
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
      <rect x="24" y="24" width="152" height="92" rx="18" fill="var(--ill-3)" fillOpacity="0.6" />
      <rect x="44" y="42" width="112" height="16" rx="8" fill="var(--qc-surface)" stroke="var(--ill-1)" strokeWidth="2" />
      <rect x="44" y="68" width="84" height="12" rx="6" fill="var(--qc-surface)" stroke="var(--ill-2)" strokeWidth="1.5" strokeOpacity="0.5" />
      <rect x="44" y="90" width="64" height="12" rx="6" fill="var(--qc-surface)" stroke="var(--ill-2)" strokeWidth="1.5" strokeOpacity="0.4" />
      <circle cx="144" cy="84" r="14" fill="var(--qc-surface)" stroke="var(--ill-1)" strokeWidth="2" />
      <path d="M138 84L142 88L150 80" stroke="var(--ill-1)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
