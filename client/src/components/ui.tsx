import { useEffect, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { AppointmentStatus, QueueEntryStatus } from '../types/api';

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
  disabled,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingText?: string;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`w-full min-h-[48px] h-12 px-5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary font-semibold text-[16px] flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${className}`}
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
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={`w-full min-h-[48px] h-12 px-5 rounded-xl bg-surface border border-border-subtle hover:bg-surface-alt text-text font-semibold text-[15px] flex items-center justify-center gap-2 active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer ${className}`}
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
  disabled,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  loadingText?: string;
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`w-full min-h-[48px] h-12 px-5 rounded-xl bg-danger-text hover:opacity-95 text-white font-semibold text-[16px] flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer ${className}`}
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

export function DoctorAvatar({ name, photoUrl, size = 'md' }: { name: string; photoUrl?: string; size?: 'sm' | 'md' | 'lg' }) {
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
      className={`${sizeClass} rounded-full bg-accent-bg text-accent-text font-bold flex items-center justify-center shrink-0`}
    >
      {initials || 'DR'}
    </div>
  );
}

export function ActionSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center"
    >
      <div
        className="fixed inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-[460px] bg-surface rounded-t-[24px] md:rounded-2xl shadow-2xl border-t md:border border-border-subtle px-5 pt-3 pb-7 pb-safe max-h-[90dvh] overflow-y-auto">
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

export function EmptyCalmIllustration() {
  return (
    <svg
      className="w-24 h-24 mx-auto"
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="48" cy="48" r="42" fill="var(--qc-accent-bg)" />
      <path
        d="M30 60C30 42 46 28 66 26C66 44 54 62 36 62C34 62 32 61.4 30 60Z"
        fill="var(--qc-primary)"
        fillOpacity="0.88"
      />
      <path
        d="M32 59C42 49 52 39 63 29"
        stroke="var(--qc-bg)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <circle cx="66" cy="64" r="6" fill="var(--qc-surface)" stroke="var(--qc-primary)" strokeWidth="2" />
    </svg>
  );
}
