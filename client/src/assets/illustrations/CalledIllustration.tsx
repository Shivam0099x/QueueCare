export function CalledIllustration({ className = 'w-[clamp(140px,34vw,200px)] h-auto' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 150"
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
      <circle cx="100" cy="76" r="58" fill="var(--ill-3)" />
      {/* Warm light beam from open door */}
      <path d="M96 36L158 24V128L96 116V36Z" fill="var(--qc-surface)" fillOpacity="0.8" />
      <rect x="64" y="34" width="46" height="86" rx="8" fill="var(--qc-surface)" stroke="var(--ill-1)" strokeWidth="3" />
      <path d="M74 42L102 48V114L74 110V42Z" fill="var(--ill-1)" />
      <circle cx="95" cy="80" r="3.5" fill="var(--qc-surface)" />
    </svg>
  );
}
