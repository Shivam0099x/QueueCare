export function HomeHeroIllustration({ className = 'w-[clamp(140px,34vw,220px)] h-auto' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 150"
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
      <circle cx="116" cy="76" r="58" fill="var(--ill-3)" />
      <circle cx="158" cy="54" r="24" fill="var(--qc-surface)" fillOpacity="0.85" />
      {/* Heart backdrop */}
      <path
        d="M116 112C116 112 78 88 78 63C78 51 87 42 98 42C106 42 112 46 116 52C120 46 126 42 134 42C145 42 154 51 154 63C154 88 116 112 116 112Z"
        fill="var(--qc-surface)"
      />
      {/* Sprout */}
      <path d="M116 96V64" stroke="var(--ill-1)" strokeWidth="4" strokeLinecap="round" />
      <path d="M116 74C102 74 94 64 96 54C106 54 114 62 116 74Z" fill="var(--ill-1)" />
      <path d="M116 70C128 70 136 60 134 50C124 50 118 58 116 70Z" fill="var(--ill-2)" fillOpacity="0.85" />
    </svg>
  );
}
