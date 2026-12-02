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
    <div className="min-h-dvh flex flex-col bg-bg text-text">
      {/* Sticky Top App Bar */}
      <header className="sticky top-0 z-40 bg-bg/90 backdrop-blur-md border-b border-border-subtle/70 pt-safe">
        <div className="max-w-[560px] mx-auto h-16 px-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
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
              <div className="w-9 h-9 rounded-xl bg-accent-bg text-primary flex items-center justify-center shrink-0">
                <Icon
                  name={resolvedTheme === 'maternity' ? 'favorite' : 'local_hospital'}
                  filled
                  className="text-[20px]"
                />
              </div>
            )}
            <h1 className="text-[18px] font-semibold text-text tracking-tight truncate">{title}</h1>
          </div>

          {/* Desktop horizontal nav when tabs are visible */}
          {!hideTabs && (
            <nav aria-label="Primary" className="hidden md:flex items-center gap-1">
              {TABS.map(tab => {
                const active = location.pathname.startsWith(tab.path);
                return (
                  <Link
                    key={tab.path}
                    to={tab.path}
                    className={`px-3 py-2 rounded-xl text-[14px] font-semibold transition-colors ${
                      active
                        ? 'bg-accent-bg text-accent-text'
                        : 'text-text-muted hover:text-text hover:bg-surface-alt'
                    }`}
                  >
                    {tab.label}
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
                className="w-9 h-9 rounded-full bg-accent-bg text-accent-text text-[13px] font-bold flex items-center justify-center border border-primary/20"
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

      {/* Main Content */}
      <main className={`flex-1 w-full max-w-[560px] mx-auto px-4 pt-5 ${hideTabs ? 'pb-28' : 'pb-24 md:pb-10'}`}>
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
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
