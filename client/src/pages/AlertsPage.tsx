import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { experienceApi } from '../api/endpoints';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnSecondary, Icon, SkeletonBlock } from '../components/ui';
import { useSocket } from '../context/SocketContext';
import type { NotificationItem, NotificationKind } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';
import { formatRelativeTime } from '../utils/time';

const KIND_META: Record<NotificationKind, { title: string; icon: string }> = {
  leave_now: { title: 'Time to leave', icon: 'directions_car' },
  doctor_delay: { title: 'Schedule update', icon: 'schedule' },
  patient_called: { title: "It's your turn", icon: 'campaign' },
  reminder_1h: { title: '1-hour reminder', icon: 'alarm' },
  reminder_24h: { title: 'Visit tomorrow', icon: 'calendar_today' },
  post_visit: { title: 'Post-visit care', icon: 'favorite' },
};

export function AlertsPage() {
  const navigate = useNavigate();
  const { refreshUnreadAlerts } = useSocket();

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await experienceApi.notifications({ limit: 20 });
      setItems(res.items);
      setNextCursor(res.nextCursor);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const loadMore = async () => {
    if (!nextCursor) return;
    setLoadingMore(true);
    try {
      const res = await experienceApi.notifications({ limit: 20, cursor: nextCursor });
      setItems(prev => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const markRead = async (item: NotificationItem) => {
    if (item.readAt) return;
    try {
      const res = await experienceApi.markNotificationRead(item.id);
      setItems(prev =>
        prev.map(n => (n.id === item.id ? { ...n, readAt: res.notification.readAt } : n))
      );
      void refreshUnreadAlerts();
    } catch {
      // non-fatal
    }
  };

  const handleRowTap = async (item: NotificationItem) => {
    await markRead(item);
    if (item.kind === 'patient_called' || item.kind === 'doctor_delay') {
      navigate('/queue');
    } else if (item.kind === 'leave_now' || item.kind === 'reminder_1h' || item.kind === 'reminder_24h') {
      navigate('/home');
    }
  };

  const unreadCount = items.filter(i => !i.readAt).length;

  return (
    <PatientLayout title="Alerts">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-[24px] font-bold text-text">Alerts</h2>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-accent-bg text-accent-text text-[12px] font-bold tabular-nums">
                  {unreadCount} new
                </span>
              )}
            </div>
            <p className="text-[14px] text-text-muted mt-0.5">
              Reminders, travel nudges, and live queue updates
            </p>
          </div>
        </div>

        {error && (
          <AlertBanner
            tone="danger"
            message={error}
            actionLabel="Retry"
            onAction={() => void load()}
          />
        )}

        {loading ? (
          <div className="flex flex-col gap-3">
            <SkeletonBlock className="h-20 rounded-xl" />
            <SkeletonBlock className="h-20 rounded-xl" />
            <SkeletonBlock className="h-20 rounded-xl" />
          </div>
        ) : items.length === 0 ? (
          <div className="py-8 flex flex-col items-center gap-6">
            <div className="text-center flex flex-col items-center gap-3">
              <div className="relative flex items-center justify-center mb-1">
                <div className="w-24 h-24 rounded-full bg-accent-bg/70 flex items-center justify-center">
                  <div className="w-16 h-16 rounded-full bg-accent-bg flex items-center justify-center">
                    <Icon name="notifications_none" className="text-[34px] text-primary" />
                  </div>
                </div>
                <div className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-sm">
                  <Icon name="check" className="text-[18px]" />
                </div>
              </div>
              <h3 className="text-[18px] font-bold text-text">You&apos;re all caught up</h3>
              <p className="text-[14px] text-text-muted max-w-[280px]">
                We&apos;ll alert you before your visit or if the queue moves.
              </p>
            </div>

            <div className="w-full bg-surface rounded-2xl border border-border-subtle p-4 shadow-sm flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-accent-bg text-primary flex items-center justify-center shrink-0">
                  <Icon name="support_agent" className="text-[20px]" />
                </div>
                <div>
                  <h4 className="text-[15px] font-bold text-text">Need to change plans?</h4>
                  <p className="text-[13px] text-text-muted mt-0.5">
                    View your upcoming visit details or browse open clinic slots anytime.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => navigate('/home')}
                  className="h-11 rounded-xl bg-surface-alt hover:bg-accent-bg text-text font-semibold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Icon name="home" className="text-[18px] text-primary" />
                  <span>My visits</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/book/clinics')}
                  className="h-11 rounded-xl bg-surface-alt hover:bg-accent-bg text-text font-semibold text-[14px] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Icon name="edit_calendar" className="text-[18px] text-primary" />
                  <span>Book visit</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-border-subtle">
            {items.map(item => {
              const unread = !item.readAt;
              const meta = KIND_META[item.kind] ?? { title: 'Update', icon: 'notifications' };
              return (
                <div
                  key={item.id}
                  className={`relative py-4 flex items-start gap-3.5 ${unread ? '' : 'opacity-85'}`}
                >
                  {unread && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-4 bottom-4 w-1 rounded-full bg-primary"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => void handleRowTap(item)}
                    className={`flex-1 text-left flex items-start gap-3 cursor-pointer ${
                      unread ? 'pl-3' : ''
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          unread
                            ? 'bg-accent-bg text-primary'
                            : 'bg-surface-alt text-text-muted'
                        }`}
                      >
                        <Icon name={meta.icon} className="text-[20px]" />
                      </div>
                      {unread && (
                        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-primary ring-2 ring-bg" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`text-[13px] font-semibold ${
                            unread ? 'text-primary' : 'text-text-muted'
                          }`}
                        >
                          {meta.title}
                        </span>
                        <span className="text-[12px] text-text-muted tabular-nums shrink-0">
                          {formatRelativeTime(item.createdAt)}
                        </span>
                      </div>
                      <p
                        className={`mt-1 text-[15px] leading-snug ${
                          unread ? 'font-semibold text-text' : 'text-text-muted'
                        }`}
                      >
                        {item.message}
                      </p>
                    </div>
                  </button>

                  {unread && (
                    <button
                      type="button"
                      onClick={() => void markRead(item)}
                      className="text-[12px] font-semibold text-primary hover:underline shrink-0 self-center min-h-[36px] px-2 cursor-pointer"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {nextCursor && (
          <BtnSecondary onClick={() => void loadMore()} disabled={loadingMore}>
            {loadingMore ? 'Loading older alerts...' : 'Load older alerts'}
          </BtnSecondary>
        )}
      </div>
    </PatientLayout>
  );
}
