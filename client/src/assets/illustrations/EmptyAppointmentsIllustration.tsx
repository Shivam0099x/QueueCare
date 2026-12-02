export function EmptyAppointmentsIllustration({ className = 'w-[clamp(140px,36vw,210px)] h-auto' }: { className?: string }) {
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
      <circle cx="100" cy="80" r="64" fill="var(--ill-3)" />
      <rect x="52" y="42" width="96" height="82" rx="16" fill="var(--qc-surface)" />
      <rect x="52" y="42" width="96" height="24" rx="16" fill="var(--ill-1)" />
      <rect x="52" y="54" width="96" height="12" fill="var(--ill-1)" />
      <circle cx="74" cy="40" r="5" fill="var(--ill-2)" />
      <circle cx="126" cy="40" r="5" fill="var(--ill-2)" />
      {/* Sprout inside calendar */}
      <path d="M100 108V84" stroke="var(--ill-1)" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M100 92C88 92 82 84 84 76C92 76 98 83 100 92Z" fill="var(--ill-1)" />
      <path d="M100 88C110 88 116 80 114 72C106 72 102 79 100 88Z" fill="var(--ill-2)" fillOpacity="0.8" />
    </svg>
  );
}
