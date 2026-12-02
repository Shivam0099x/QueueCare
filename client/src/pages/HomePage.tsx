import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { appointmentsApi, experienceApi, queueApi } from '../api/endpoints';
import { PatientLayout } from '../components/PatientLayout';
import {
  AlertBanner,
  BtnPrimary,
  DoctorAvatar,
  EmptyCalmIllustration,
  Icon,
  SkeletonBlock,
  StatusPill,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useSocket } from '../context/SocketContext';
import type { Appointment, ExperienceConfig, NotificationItem, PatientQueueSnapshot, TipItem } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';
import { formatVisitDayAndRange, isWithinCheckInWindow } from '../utils/time';

export function HomePage() {
  const navigate = useNavigate();
  const { user, setResolvedTheme } = useAuth();
  const { clinicsById, doctorsById, ensureClinics, ensureDoctors } = useCatalog();
  const { lastAppointmentUpdate, latestQueuePositions, reconnectTick } = useSocket();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [experience, setExperience] = useState<ExperienceConfig | null>(null);
  const [tip, setTip] = useState<TipItem | null>(null);
  const [queueSnap, setQueueSnap] = useState<PatientQueueSnapshot | null>(null);
  const [unreadNotifications, setUnreadNotifications] = useState<NotificationItem[]>([]);
  const [showAllVisits, setShowAllVisits] = useState(false);

  const primaryAppointment = useMemo(() => {
    const active = appointments.filter(a => ['in_consultation', 'checked_in', 'booked'].includes(a.status));
    if (!active.length) return null;
    const priorityRank = (s: Appointment['status']) => (s === 'in_consultation' ? 0 : s === 'checked_in' ? 1 : 2);
    return [...active].sort((a, b) => {
      const rankDiff = priorityRank(a.status) - priorityRank(b.status);
      if (rankDiff !== 0) return rankDiff;
      return Date.parse(a.startAt) - Date.parse(b.startAt);
    })[0]!;
  }, [appointments]);

  const recentCompleted = useMemo(() => {
    return appointments
      .filter(a => a.status === 'completed')
      .sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt))[0] ?? null;
  }, [appointments]);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [apptsRes, clinics] = await Promise.all([
        appointmentsApi.list({ limit: 50 }),
        ensureClinics(),
      ]);
      const items = apptsRes.items;
      setAppointments(items);

      const clinicIds = Array.from(new Set(items.map(a => a.clinicId)));
      await Promise.all(clinicIds.map(cid => ensureDoctors(cid).catch(() => [])));
      if (clinicIds.length === 0 && clinics.length > 0) {
        // nothing extra needed
      }

      const active = items.find(a => ['in_consultation', 'checked_in', 'booked'].includes(a.status));
      const [expRes, tipsRes, notifRes] = await Promise.all([
        experienceApi.get(active?.id),
        experienceApi.tips('general', active?.id).catch(() => ({ items: [] })),
        experienceApi.notifications({ limit: 10 }).catch(() => ({ items: [] })),
      ]);

      setExperience(expRes);
      if (user?.role === 'patient') {
        setResolvedTheme(expRes.themeKey);
      }
      setTip(tipsRes.items[0] ?? null);
      setUnreadNotifications(notifRes.items.filter(n => !n.readAt));

      if (active && (active.status === 'checked_in' || active.status === 'in_consultation')) {
        const snap = await queueApi.myQueue(active.id).catch(() => null);
        setQueueSnap(snap);
      } else {
        setQueueSnap(null);
      }
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [ensureClinics, ensureDoctors, setResolvedTheme, user?.role]);

  useEffect(() => {
    void loadData();
  }, [loadData, reconnectTick]);

  // Apply live appointment updates without full reload
  useEffect(() => {
    if (!lastAppointmentUpdate) return;
    setAppointments(prev =>
      prev.map(a =>
        a.id === lastAppointmentUpdate.appointmentId
          ? {
              ...a,
              status: lastAppointmentUpdate.status,
              slotId: lastAppointmentUpdate.slotId,
              startAt: lastAppointmentUpdate.startAt,
              endAt: lastAppointmentUpdate.endAt,
            }
          : a
      )
    );
  }, [lastAppointmentUpdate]);

  const liveSocketPosition = primaryAppointment ? latestQueuePositions[primaryAppointment.id] : undefined;
  const effectiveToken = liveSocketPosition?.tokenNumber ?? queueSnap?.tokenNumber ?? null;
  const effectiveStatus = liveSocketPosition?.status ?? queueSnap?.status ?? primaryAppointment?.status;
  const effectiveEstimate = liveSocketPosition?.estimate ?? queueSnap?.estimate ?? null;

  const clinic = primaryAppointment ? clinicsById[primaryAppointment.clinicId] : undefined;
  const doctor = primaryAppointment ? doctorsById[primaryAppointment.doctorId] : undefined;
  const leaveNowAlert = unreadNotifications.find(n => n.kind === 'leave_now');

  const firstName = user?.name.split(/\s+/)[0] ?? 'there';
  const greetingText = experience?.greeting ?? `Welcome, ${firstName}`;
  const isMaternity =
    experience?.themeKey === 'maternity' || primaryAppointment?.visitCategory === 'pregnancy';

  const renderHero = () => {
    if (loading) {
      return <SkeletonBlock className="h-44 w-full rounded-2xl" />;
    }

    if (!primaryAppointment) {
      return (
        <section className="flex flex-col items-center text-center py-6 px-2">
          <EmptyCalmIllustration />
          <h2 className="mt-5 text-[20px] font-bold text-text leading-snug">
            No visits scheduled right now.
          </h2>
          <p className="mt-1.5 text-[15px] text-text-muted max-w-[280px]">
            Ready whenever you need care. Book an in-clinic visit in under a minute.
          </p>
          <div className="w-full mt-6">
            <BtnPrimary onClick={() => navigate('/book/clinics')}>
              <span>Book a visit</span>
              <Icon name="arrow_forward" className="text-[20px]" />
            </BtnPrimary>
          </div>
          {recentCompleted && (
            <Link
              to={`/appointments/${recentCompleted.id}/feedback`}
              className="mt-4 inline-flex items-center gap-1.5 text-[14px] font-semibold text-primary hover:underline min-h-[44px]"
            >
              <Icon name="sentiment_satisfied" className="text-[18px]" />
              <span>Share feedback on your recent visit</span>
            </Link>
          )}
        </section>
      );
    }

    const { dayText, timeRange } = formatVisitDayAndRange(
      primaryAppointment.startAt,
      primaryAppointment.endAt,
      clinic?.timezone
    );
    const checkInWindow = isWithinCheckInWindow(primaryAppointment.startAt);
    const isCheckedIn =
      primaryAppointment.status === 'checked_in' || primaryAppointment.status === 'in_consultation';

    return (
      <section className="bg-surface rounded-2xl p-5 shadow-[0_2px_10px_rgba(15,23,20,0.06)] border border-border-subtle">
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigate(`/appointments/${primaryAppointment.id}`)}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate(`/appointments/${primaryAppointment.id}`);
            }
          }}
          className="cursor-pointer focus:outline-none"
        >
          <div className="flex items-start justify-between gap-3">
            <StatusPill status={effectiveStatus ?? primaryAppointment.status} />
            {isCheckedIn && effectiveToken !== null ? (
              <div className="text-right">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted block">
                  Token
                </span>
                <span className="text-[26px] font-extrabold text-primary tabular-nums leading-none">
                  #{String(effectiveToken).padStart(2, '0')}
                </span>
              </div>
            ) : (
              <DoctorAvatar name={doctor?.name ?? 'Doctor'} photoUrl={doctor?.photoUrl} size="md" />
            )}
          </div>

          <div className="mt-3">
            <h2 className="text-[18px] font-bold text-text leading-snug">
              {doctor?.name ?? 'Clinic Doctor'}
            </h2>
            <p className="text-[14px] text-text-muted mt-0.5">
              {doctor ? `${doctor.speciality} · ` : ''}
              {clinic?.name ?? 'Clinic'}
            </p>
          </div>

          <div className="mt-3.5 flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-surface-alt text-[14px] font-medium text-text">
            <Icon name="calendar_today" filled className="text-[18px] text-primary shrink-0" />
            <span className="tabular-nums">
              {dayText} · {timeRange}
            </span>
          </div>

          {!isCheckedIn && primaryAppointment.status === 'booked' && (
            <div className="mt-3 rounded-xl bg-accent-bg text-accent-text px-3 py-2.5 flex items-center gap-2.5 text-[14px] font-medium">
              <Icon
                name={checkInWindow.open ? 'check_circle' : 'schedule'}
                filled
                className="text-[18px] text-primary shrink-0"
              />
              <span>
                {checkInWindow.open
                  ? 'Check-in is open now.'
                  : checkInWindow.tooEarly
                    ? `Check-in opens 60 min before (${checkInWindow.opensAtText}).`
                    : 'Check-in window passed — speak with reception.'}
              </span>
            </div>
          )}

          {isCheckedIn && effectiveEstimate && (
            <div className="mt-3 rounded-xl bg-accent-bg text-accent-text px-3 py-2.5 flex items-center justify-between text-[14px] font-medium">
              <span>Estimated wait</span>
              <span className="font-bold tabular-nums">{effectiveEstimate.label}</span>
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-col gap-2">
          {isCheckedIn ? (
            <BtnPrimary onClick={() => navigate(`/queue?appointmentId=${primaryAppointment.id}`)}>
              <span>Open live queue</span>
              <Icon name="arrow_forward" className="text-[20px]" />
            </BtnPrimary>
          ) : checkInWindow.open ? (
            <BtnPrimary onClick={() => navigate(`/appointments/${primaryAppointment.id}/check-in`)}>
              <span>Check in now</span>
              <Icon name="arrow_forward" className="text-[20px]" />
            </BtnPrimary>
          ) : (
            <BtnPrimary onClick={() => navigate(`/appointments/${primaryAppointment.id}`)}>
              <span>View visit details</span>
              <Icon name="arrow_forward" className="text-[20px]" />
            </BtnPrimary>
          )}
        </div>
      </section>
    );
  };

  return (
    <PatientLayout title="Home">
      <div className="flex flex-col gap-5">
        {/* Greeting */}
        <section className="pt-1">
          {primaryAppointment && (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent-bg text-accent-text text-[12px] font-semibold mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span>{isMaternity ? 'Prenatal Visit Today' : 'Upcoming Care'}</span>
            </div>
          )}
          <h2 className="text-[24px] font-bold text-text tracking-tight leading-tight">
            {greetingText}
          </h2>
          <p className="text-[15px] text-text-muted mt-1">
            {primaryAppointment
              ? `Your ${isMaternity ? 'prenatal ' : ''}visit is scheduled for ${formatVisitDayAndRange(primaryAppointment.startAt, primaryAppointment.endAt, clinic?.timezone).dayText}.`
              : "We're glad you're here."}
          </p>
        </section>

        {error && (
          <AlertBanner
            tone="danger"
            message={error}
            actionLabel="Try again"
            onAction={() => void loadData()}
          />
        )}

        {leaveNowAlert && (
          <AlertBanner
            tone="info"
            message={leaveNowAlert.message}
            actionLabel="View alerts"
            onAction={() => navigate('/alerts')}
          />
        )}

        {renderHero()}

        {/* Hairline Divider & Warm Tip */}
        {tip && (
          <>
            <div className="w-full h-px bg-border-subtle" />
            <Link
              to="/tips"
              className="flex items-start gap-3 py-1 group"
            >
              <div className="w-8 h-8 rounded-full bg-accent-bg text-primary flex items-center justify-center shrink-0 mt-0.5">
                <Icon name="eco" filled className="text-[18px]" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] text-text leading-relaxed group-hover:text-primary transition-colors">
                  {tip.text}
                </p>
                <span className="text-[12px] font-semibold text-primary mt-0.5 inline-block">
                  Calm waiting &amp; prep tips →
                </span>
              </div>
            </Link>
          </>
        )}

        {/* Secondary links */}
        {primaryAppointment && (
          <div className="flex items-center justify-between pt-1">
            <Link
              to="/book/clinics"
              className="inline-flex items-center gap-1 text-[14px] font-semibold text-primary hover:underline min-h-[44px]"
            >
              <span>Book another visit</span>
              <Icon name="chevron_right" className="text-[18px]" />
            </Link>
            <Link
              to={`/appointments/${primaryAppointment.id}`}
              className="text-[14px] font-medium text-text-muted hover:text-text min-h-[44px] inline-flex items-center"
            >
              Manage visit
            </Link>
          </div>
        )}

        {/* Progressive disclosure for all past & upcoming visits */}
        {appointments.length > (primaryAppointment ? 1 : 0) && (
          <div className="pt-1">
            <div className="w-full h-px bg-border-subtle mb-3" />
            <button
              type="button"
              onClick={() => setShowAllVisits(v => !v)}
              className="w-full flex items-center justify-between py-2 text-[14px] font-semibold text-text hover:text-primary cursor-pointer min-h-[44px]"
            >
              <span>All past &amp; upcoming visits ({appointments.length})</span>
              <Icon name={showAllVisits ? 'expand_less' : 'expand_more'} className="text-[20px]" />
            </button>
            {showAllVisits && (
              <div className="flex flex-col divide-y divide-border-subtle mt-1">
                {appointments.map(appt => {
                  const c = clinicsById[appt.clinicId];
                  const d = doctorsById[appt.doctorId];
                  const fmt = formatVisitDayAndRange(appt.startAt, appt.endAt, c?.timezone);
                  return (
                    <Link
                      key={appt.id}
                      to={`/appointments/${appt.id}`}
                      className="py-3 flex items-center justify-between gap-3 hover:bg-surface-alt/60 rounded-lg px-1 transition-colors min-h-[56px]"
                    >
                      <div className="min-w-0">
                        <p className="text-[15px] font-semibold text-text truncate">
                          {d?.name ?? 'Clinic Doctor'}
                        </p>
                        <p className="text-[13px] text-text-muted tabular-nums">
                          {fmt.dayText} · {fmt.timeRange}
                        </p>
                      </div>
                      <StatusPill status={appt.status} />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </PatientLayout>
  );
}
