export function CalmWaitingIllustration({ className = 'w-[clamp(140px,36vw,210px)] h-auto' }: { className?: string }) {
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
      <circle cx="100" cy="80" r="66" fill="var(--ill-3)" fillOpacity="0.55" />
      <circle cx="100" cy="80" r="48" fill="var(--ill-3)" />
      <circle cx="100" cy="80" r="32" fill="var(--qc-surface)" />
      <path d="M84 96C84 74 102 60 120 58C120 76 108 94 90 96C88 96 86 96 84 96Z" fill="var(--ill-1)" />
      <path d="M86 94C96 84 106 74 116 62" stroke="var(--qc-surface)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
