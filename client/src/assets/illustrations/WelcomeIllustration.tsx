export function WelcomeIllustration({ className = 'w-[clamp(160px,40vw,300px)] h-auto' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 280 200"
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
      <rect x="20" y="20" width="240" height="160" rx="28" fill="var(--ill-3)" />
      {/* Sunlit window */}
      <rect x="44" y="38" width="84" height="68" rx="14" fill="var(--qc-surface)" />
      <line x1="86" y1="38" x2="86" y2="106" stroke="var(--ill-3)" strokeWidth="3" />
      <line x1="44" y1="72" x2="128" y2="72" stroke="var(--ill-3)" strokeWidth="3" />
      <circle cx="104" cy="54" r="8" fill="var(--ill-3)" />
      {/* Plant */}
      <rect x="200" y="106" width="24" height="24" rx="6" fill="var(--ill-2)" />
      <path d="M212 106C212 86 196 76 186 80C188 94 200 104 212 106Z" fill="var(--ill-1)" />
      <path d="M212 104C214 82 230 74 238 80C236 94 224 102 212 104Z" fill="var(--ill-1)" fillOpacity="0.75" />
      {/* Calm reception desk */}
      <rect x="44" y="130" width="192" height="34" rx="12" fill="var(--qc-surface)" />
      <rect x="58" y="142" width="68" height="8" rx="4" fill="var(--ill-3)" />
      <rect x="148" y="114" width="38" height="16" rx="6" fill="var(--ill-1)" />
      <circle cx="167" cy="147" r="6" fill="var(--ill-1)" fillOpacity="0.2" />
    </svg>
  );
}
