export function MaternityCradleIllustration({ className = 'w-[clamp(140px,36vw,210px)] h-auto' }: { className?: string }) {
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
      {/* Crescent moon & gentle stars */}
      <path d="M138 42C132 45 129 52 132 58C135 64 142 67 148 64C142 66 136 62 135 55C134 49 135 45 138 42Z" fill="var(--ill-2)" />
      <circle cx="62" cy="52" r="4" fill="var(--ill-1)" fillOpacity="0.4" />
      <circle cx="148" cy="86" r="3.5" fill="var(--ill-1)" fillOpacity="0.4" />
      {/* Soft cradle */}
      <path d="M62 84C62 104 79 118 100 118C121 118 138 104 138 84H62Z" fill="var(--qc-surface)" stroke="var(--ill-1)" strokeWidth="3" />
      <path d="M62 84C62 66 78 52 96 52V84" fill="var(--ill-3)" stroke="var(--ill-1)" strokeWidth="3" />
      <path d="M56 122C74 130 126 130 144 122" stroke="var(--ill-2)" strokeWidth="3.5" strokeLinecap="round" />
      {/* Tender sprout */}
      <path d="M112 78C118 68 128 68 132 72C128 80 120 82 112 78Z" fill="var(--ill-1)" />
    </svg>
  );
}
