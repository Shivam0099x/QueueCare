import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { AppointmentStatus, QueueEntryStatus } from '../types/api';
import { formatIndianPhoneInput } from '../utils/time';

export function Icon({
  name,
  filled = false,
  className = 'text-[20px]',
}: {
  name: string;
  filled?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`material-symbols-outlined ${filled ? 'icon-fill' : ''} ${className}`}
    >
      {name}
    </span>
  );
}

export function BtnPrimary({
  loading,
  loadingText,
  children,
  className = '',
  fullWidthOnDesktop = false,
  disabled,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingText?: string;
  fullWidthOnDesktop?: boolean;
}) {
  const widthCls = fullWidthOnDesktop
    ? 'w-full'
    : 'w-full md:w-auto md:min-w-[180px] md:max-w-[360px]';
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${widthCls} min-h-[48px] h-12 px-6 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-semibold text-[16px] flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${className}`}
      {...rest}
    >
      {loading ? (
        <>
          <Icon name="progress_activity" className="text-[20px] animate-spin" />
          <span>{loadingText ?? 'Please wait...'}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function BtnSecondary({
  children,
  className = '',
  fullWidthOnDesktop = false,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { fullWidthOnDesktop?: boolean }) {
  const widthCls = fullWidthOnDesktop
    ? 'w-full'
    : 'w-full md:w-auto md:min-w-[160px] md:max-w-[360px]';
  return (
    <button
      type={type}
      className={`${widthCls} min-h-[48px] h-12 px-5 rounded-xl bg-surface border border-border-subtle hover:bg-surface-alt text-text font-semibold text-[15px] flex items-center justify-center gap-2 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function BtnDanger({
  loading,
  loadingText,
  children,
  className = '',
  fullWidthOnDesktop = false,
  disabled,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingText?: string;
  fullWidthOnDesktop?: boolean;
}) {
  const widthCls = fullWidthOnDesktop
    ? 'w-full'
    : 'w-full md:w-auto md:min-w-[180px] md:max-w-[360px]';
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`${widthCls} min-h-[48px] h-12 px-6 rounded-xl bg-danger-text hover:opacity-95 text-white font-semibold text-[16px] flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer ${className}`}
      {...rest}
    >
      {loading ? (
        <>
          <Icon name="progress_activity" className="text-[20px] animate-spin" />
          <span>{loadingText ?? 'Processing...'}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function MobilePhoneInput({
  id,
  label = 'Mobile number',
  value,
  onChange,
  error,
  required = false,
  helperText,
}: {
  id: string;
  label?: string;
  value: string;
  onChange: (formatted: string) => void;
  error?: boolean;
  required?: boolean;
  helperText?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[14px] font-semibold text-text">
        {label} {required && <span className="text-danger-text">*</span>}
      </label>
      <div
        className={`h-12 bg-surface rounded-xl px-4 flex items-center gap-3 border ${
          error ? 'border-danger-text' : 'border-border-strong'
        } focus-within:border-primary`}
      >
        <span className="text-[15px] font-semibold text-text tabular-nums shrink-0">+91</span>
        <div className="w-px h-5 bg-border-subtle shrink-0" />
        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="98765 43210"
          value={value}
          onChange={e => onChange(formatIndianPhoneInput(e.target.value))}
          className="w-full bg-transparent text-[16px] text-text tabular-nums placeholder:text-text-muted/70 focus:outline-none"
        />
      </div>
      {helperText && <p className="text-[12px] text-text-muted">{helperText}</p>}
    </div>
  );
}

const STATUS_STYLES: Record<string, { bg: string; text: string; dot: string; label: string; extra?: string }> = {
  booked: { bg: 'bg-info-bg', text: 'text-info-text', dot: 'bg-info-text', label: 'Booked' },
  checked_in: { bg: 'bg-accent-bg', text: 'text-accent-text', dot: 'bg-primary', label: 'Checked in' },
  waiting: { bg: 'bg-accent-bg', text: 'text-accent-text', dot: 'bg-primary', label: 'Waiting' },
  called: {
    bg: 'bg-success-bg',
    text: 'text-success-text',
    dot: 'bg-success-text animate-pulse',
    label: 'Now Calling',
    extra: 'border border-success-text/30 font-bold',
  },
  in_consultation: {
    bg: 'bg-primary',
    text: 'text-on-primary',
    dot: 'bg-on-primary',
    label: 'In consultation',
  },
  skipped: { bg: 'bg-warn-bg', text: 'text-warn-text', dot: 'bg-warn-text', label: 'Skipped' },
  completed: { bg: 'bg-surface-alt', text: 'text-text-muted', dot: 'bg-text-muted', label: 'Completed' },
  done: { bg: 'bg-surface-alt', text: 'text-text-muted', dot: 'bg-text-muted', label: 'Completed' },
  cancelled: { bg: 'bg-danger-bg', text: 'text-danger-text', dot: 'bg-danger-text', label: 'Cancelled' },
  no_show: { bg: 'bg-danger-bg', text: 'text-danger-text', dot: 'bg-danger-text', label: 'Missed' },
};

export function StatusPill({ status }: { status: AppointmentStatus | QueueEntryStatus | string }) {
  const cfg = STATUS_STYLES[status] ?? {
    bg: 'bg-surface-alt',
    text: 'text-text-muted',
    dot: 'bg-text-muted',
    label: status,
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-semibold tracking-wide ${cfg.bg} ${cfg.text} ${cfg.extra ?? ''}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      <span>{cfg.label}</span>
    </span>
  );
}

export function AlertBanner({
  tone = 'info',
  message,
  actionLabel,
  onAction,
}: {
  tone?: 'info' | 'warn' | 'danger' | 'success';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const toneStyles = {
    info: 'bg-info-bg text-info-text border-info-text/15',
    warn: 'bg-warn-bg text-warn-text border-warn-text/15',
    danger: 'bg-danger-bg text-danger-text border-danger-text/15',
    success: 'bg-success-bg text-success-text border-success-text/20',
  }[tone];

  const iconName = {
    info: 'info',
    warn: 'schedule',
    danger: 'error',
    success: 'check_circle',
  }[tone];

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 flex items-start gap-2.5 text-[14px] leading-snug ${toneStyles}`}
    >
      <Icon name={iconName} filled className="text-[19px] shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <p className="font-medium">{message}</p>
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className="mt-1.5 font-semibold underline underline-offset-4 cursor-pointer min-h-[32px] inline-flex items-center"
          >
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}

const AVATAR_TINTS = [
  'bg-accent-bg text-accent-text',
  'bg-info-bg text-info-text',
  'bg-success-bg text-success-text',
  'bg-warn-bg text-warn-text',
] as const;

function tintForSeed(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TINTS[hash % AVATAR_TINTS.length]!;
}

export function DoctorAvatar({
  id,
  name,
  photoUrl,
  size = 'md',
}: {
  id?: string;
  name: string;
  photoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const initials = name
    .replace(/^Dr\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase() ?? '')
    .join('');

  const sizeClass = {
    sm: 'w-10 h-10 text-[14px]',
    md: 'w-12 h-12 text-[16px]',
    lg: 'w-14 h-14 text-[18px]',
  }[size];

  if (photoUrl) {
    return (
      <img
        src={photoUrl}
        alt={name}
        className={`${sizeClass} rounded-full object-cover border border-border-subtle shrink-0 bg-accent-bg`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} rounded-full ${tintForSeed(id ?? name)} font-bold flex items-center justify-center shrink-0`}
    >
      {initials || 'DR'}
    </div>
  );
}

export function ClinicHeaderBand({ name, subtitle }: { name: string; subtitle?: string }) {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-accent-bg border border-border-subtle px-5 py-4">
      <svg
        aria-hidden="true"
        viewBox="0 0 120 80"
        className="absolute right-0 top-0 h-full w-32 text-primary opacity-10 pointer-events-none"
        fill="none"
      >
        <circle cx="96" cy="18" r="28" fill="currentColor" />
        <circle cx="64" cy="64" r="18" fill="currentColor" />
      </svg>
      <div className="relative z-10">
        <h2 className="text-[18px] font-bold text-accent-text leading-snug">{name}</h2>
        {subtitle && <p className="text-[13px] text-text-muted mt-0.5">{subtitle}</p>}
      </div>
    </div>
  );
}

export function ActionSheet({
  open,
  onClose,
  title,
  variant = 'sheet',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  variant?: 'sheet' | 'drawer';
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement as HTMLElement | null;

    const panel = panelRef.current;
    const focusables = panel
      ? Array.from(
          panel.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        )
      : [];
    focusables[0]?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && focusables.length > 0) {
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      openerRef.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  const isDrawer = variant === 'drawer';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className={`fixed inset-0 z-50 flex ${
        isDrawer ? 'items-end md:items-stretch md:justify-end' : 'items-end md:items-center justify-center'
      }`}
    >
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        className={
          isDrawer
            ? 'relative z-10 w-full md:w-[400px] md:h-full bg-surface rounded-t-[24px] md:rounded-none md:rounded-l-2xl shadow-2xl border-t md:border-t-0 md:border-l border-border-subtle px-5 pt-3 pb-7 pb-safe max-h-[90dvh] md:max-h-none overflow-y-auto'
            : 'relative z-10 w-full max-w-[440px] bg-surface rounded-t-[24px] md:rounded-2xl shadow-2xl border-t md:border border-border-subtle px-5 pt-3 pb-7 pb-safe max-h-[90dvh] overflow-y-auto'
        }
      >
        <div className="w-12 h-1.5 bg-border-subtle rounded-full mx-auto mb-3 md:hidden" />
        <div className="flex items-start justify-between gap-3 pb-3">
          <h2 className="text-[20px] font-bold text-text leading-tight">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-11 h-11 -mr-2 -mt-1.5 rounded-full flex items-center justify-center text-text-muted hover:text-text hover:bg-surface-alt transition-colors cursor-pointer shrink-0"
          >
            <Icon name="close" className="text-[22px]" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function SkeletonBlock({ className = 'h-20 w-full rounded-2xl' }: { className?: string }) {
  return <div className={`animate-pulse bg-surface-alt ${className}`} />;
}
