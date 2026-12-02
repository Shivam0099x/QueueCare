export function EmptyAlertsIllustration({ className = 'w-[clamp(140px,36vw,200px)] h-auto' }: { className?: string }) {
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
      <circle cx="100" cy="82" r="62" fill="var(--ill-3)" />
      <path
        d="M100 42C82 42 68 56 68 74V94L58 106H142L132 94V74C132 56 118 42 100 42Z"
        fill="var(--qc-surface)"
        stroke="var(--ill-1)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M90 112C92 118 96 122 100 122C104 122 108 118 110 112" stroke="var(--ill-2)" strokeWidth="3.5" strokeLinecap="round" />
      {/* Soft stars */}
      <path d="M148 48L151 55L158 58L151 61L148 68L145 61L138 58L145 55L148 48Z" fill="var(--ill-1)" />
      <circle cx="54" cy="54" r="5" fill="var(--ill-2)" fillOpacity="0.45" />
      <circle cx="144" cy="112" r="4" fill="var(--ill-1)" fillOpacity="0.4" />
    </svg>
  );
}
