export function ThankYouIllustration({ className = 'w-[clamp(140px,34vw,200px)] h-auto' }: { className?: string }) {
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
      <path
        d="M100 112C100 112 64 90 64 66C64 55 73 46 84 46C91 46 97 50 100 56C103 50 109 46 116 46C127 46 136 55 136 66C136 90 100 112 100 112Z"
        fill="var(--qc-surface)"
        stroke="var(--ill-1)"
        strokeWidth="3"
      />
      <path d="M88 86C88 74 100 64 112 62C112 74 104 86 92 86H88Z" fill="var(--ill-1)" />
      <circle cx="52" cy="54" r="4" fill="var(--ill-2)" fillOpacity="0.45" />
      <circle cx="148" cy="60" r="5" fill="var(--ill-1)" fillOpacity="0.45" />
      <circle cx="140" cy="110" r="3.5" fill="var(--ill-2)" fillOpacity="0.4" />
    </svg>
  );
}
