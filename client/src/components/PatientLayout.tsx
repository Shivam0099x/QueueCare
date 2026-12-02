import { type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { Icon } from './ui';

interface PatientLayoutProps {
  title: string;
  showBack?: boolean;
  onBack?: () => void;
  hideTabs?: boolean;
  rightSlot?: ReactNode;
  stepProgress?: number; // 0..100 for linear booking flow
  maxWidthClass?: string;
  children: ReactNode;
}

const TABS = [
  { path: '/home', label: 'Home', icon: 'home' },
  { path: '/queue', label: 'Queue', icon: 'confirmation_number' },
  { path: '/alerts', label: 'Alerts', icon: 'notifications' },
  { path: '/profile', label: 'Profile', icon: 'account_circle' },
] as const;

export function PatientLayout({
  title,
  showBack = false,
  onBack,
  hideTabs = false,
  rightSlot,
  stepProgress,
  maxWidthClass = 'max-w-[1120px]',
  children,
}: PatientLayoutProps) {
  const { user, resolvedTheme } = useAuth();
  const { connectionState, unreadAlertsCount } = useSocket();
  const location = useLocation();
  const navigate = useNavigate();

  const initials = user?.name
    ? user.name
        .split(/\s+/)
        .slice(0, 2)
        .map(w => w[0]?.toUpperCase() ?? '')
        .join('')
    : 'QC';

  const handleBack = () => {
    if (onBack) onBack();
    else navigate(-1);
  };

  return (
    <div className="min-h-dvh flex flex-col bg-bg text-text overflow-x-clip">
      {/* Top App Bar (Mobile header + Desktop top navigation bar from 768px up) */}
      <header className="sticky top-0 z-40 bg-bg/95 backdrop-blur-md border-b border-border-subtle/70 pt-safe">
        <div className={`${maxWidthClass} mx-auto h-16 px-4 md:px-6 lg:px-8 flex items-center justify-between gap-4`}>
          <div className="flex items-center gap-2.5 min-w-0">
            {showBack ? (
              <button
                type="button"
                onClick={handleBack}
                aria-label="Go back"
                className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center text-text hover:bg-surface-alt transition-colors cursor-pointer shrink-0"
              >
                <Icon name="arrow_back" className="text-[22px]" />
              </button>
            ) : (
              <Link
                to="/home"
                className="w-9 h-9 rounded-xl bg-accent-bg text-primary flex items-center justify-center shrink-0"
              >
                <Icon
                  name={resolvedTheme === 'maternity' ? 'favorite' : 'eco'}
                  filled
                  className="text-[20px]"
                />
              </Link>
            )}
            <h1 className="text-[18px] font-semibold text-text tracking-tight truncate md:hidden">
              {title}
            </h1>
            <span className="hidden md:inline text-[18px] font-bold text-text tracking-tight">
              QueueCare
            </span>
          </div>

          {/* Desktop / Tablet Top Navigation Bar (>= 768px) */}
          {!hideTabs && (
            <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
              {TABS.map(tab => {
                const active = location.pathname.startsWith(tab.path);
                return (
                  <Link
                    key={tab.path}
                    to={tab.path}
                    aria-current={active ? 'page' : undefined}
                    className={`relative px-4 py-2 min-h-[44px] inline-flex items-center gap-2 rounded-xl text-[14px] font-semibold transition-colors ${
                      active
                        ? 'bg-accent-bg text-accent-text'
                        : 'text-text-muted hover:text-text hover:bg-surface-alt'
                    }`}
                  >
                    <Icon name={tab.icon} filled={active} className="text-[19px]" />
                    <span>{tab.label}</span>
                    {tab.path === '/alerts' && unreadAlertsCount > 0 && (
                      <span
                        aria-label={`${unreadAlertsCount} unread alerts`}
                        className="w-2 h-2 rounded-full bg-danger-text"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {connectionState === 'reconnecting' && (
              <span className="px-2.5 py-1 rounded-full bg-warn-bg text-warn-text text-[12px] font-semibold">
                Reconnecting...
              </span>
            )}
            {connectionState === 'offline' && (
              <span className="px-2.5 py-1 rounded-full bg-surface-alt text-text-muted text-[12px] font-semibold">
                Offline
              </span>
            )}
            {rightSlot}
            {!rightSlot && (
              <Link
                to="/profile"
                aria-label="Profile and preferences"
                className="w-10 h-10 rounded-full bg-accent-bg text-accent-text text-[13px] font-bold flex items-center justify-center border border-primary/20 hover:opacity-90"
              >
                {initials}
              </Link>
            )}
          </div>
        </div>
        {typeof stepProgress === 'number' && (
          <div className="w-full h-1 bg-surface-alt">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${Math.min(100, Math.max(0, stepProgress))}%` }}
            />
          </div>
        )}
      </header>

      {/* Main Content with bottom padding >= nav height + safe area so nothing is ever cut off */}
      <main
        className={`flex-1 w-full ${maxWidthClass} mx-auto px-4 md:px-6 lg:px-8 pt-6 ${
          hideTabs
            ? 'pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] md:pb-12'
            : 'pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-12'
        }`}
      >
        {children}
      </main>

      {/* Mobile Bottom Tab Bar (< 768px only) */}
      {!hideTabs && (
        <nav
          aria-label="Patient navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-surface/95 backdrop-blur-md border-t border-border-subtle pb-safe"
        >
          <div className="max-w-[560px] mx-auto h-16 px-2 flex items-center justify-around">
            {TABS.map(tab => {
              const active = location.pathname.startsWith(tab.path);
              return (
                <Link
                  key={tab.path}
                  to={tab.path}
                  aria-current={active ? 'page' : undefined}
                  className={`min-w-[64px] min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors ${
                    active ? 'text-primary font-semibold' : 'text-text-muted hover:text-text'
                  }`}
                >
                  <div className="relative flex items-center justify-center">
                    <Icon name={tab.icon} filled={active} className="text-[24px]" />
                    {tab.path === '/alerts' && unreadAlertsCount > 0 && (
                      <span
                        aria-label={`${unreadAlertsCount} unread alerts`}
                        className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-danger-text ring-2 ring-surface"
                      />
                    )}
                  </div>
                  <span className="text-[11px] leading-tight">{tab.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
