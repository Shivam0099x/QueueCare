import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { appointmentsApi, experienceApi, queueApi } from '../api/endpoints';
import {
  EmptyAppointmentsIllustration,
  HomeHeroIllustration,
  MaternityCradleIllustration,
} from '../assets/illustrations';
import { PatientLayout } from '../components/PatientLayout';
import {
  AlertBanner,
  BtnPrimary,
  DoctorAvatar,
  Icon,
  SkeletonBlock,
  StatusPill,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useSocket } from '../context/SocketContext';
import type { Appointment, ExperienceConfig, NotificationItem, PatientQueueSnapshot, TipItem } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';
import { formatVisitDayAndRange, formatWaitLabel, isWithinCheckInWindow } from '../utils/time';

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

  const pastOrOtherAppointments = useMemo(
    () => appointments.filter(a => a.id !== primaryAppointment?.id),
    [appointments, primaryAppointment?.id]
  );

  const recentCompleted = useMemo(() => {
    return appointments
      .filter(a => a.status === 'completed')
      .sort((a, b) => Date.parse(b.startAt) - Date.parse(a.startAt))[0] ?? null;
  }, [appointments]);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [apptsRes] = await Promise.all([
        appointmentsApi.list({ limit: 50 }),
        ensureClinics(),
      ]);
      const items = apptsRes.items;
      setAppointments(items);

      const clinicIds = Array.from(new Set(items.map(a => a.clinicId)));
      await Promise.all(clinicIds.map(cid => ensureDoctors(cid).catch(() => [])));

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
      return <SkeletonBlock className="h-48 w-full rounded-2xl" />;
    }

    if (!primaryAppointment) {
      return (
        <section className="bg-surface rounded-2xl border border-border-subtle p-6 shadow-sm flex flex-col items-center text-center">
          {isMaternity ? (
            <MaternityCradleIllustration className="w-[clamp(140px,36vw,200px)] h-auto" />
          ) : (
            <EmptyAppointmentsIllustration className="w-[clamp(140px,36vw,200px)] h-auto" />
          )}
          <h2 className="mt-4 text-[20px] font-bold text-text leading-snug">
            No visits scheduled right now.
          </h2>
          <p className="mt-1.5 text-[15px] text-text-muted max-w-[300px]">
            Ready whenever you need care. Book an in-clinic visit in under a minute.
          </p>
          <div className="mt-6 w-full md:w-auto">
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
      <section className="bg-surface rounded-2xl p-6 shadow-[0_2px_10px_rgba(15,23,20,0.06)] border border-border-subtle">
        <div
          role="button"
          tabIndex={0}
          aria-label={`View details for visit with ${doctor?.name ?? 'Clinic Doctor'}`}
          onClick={() => navigate(`/appointments/${primaryAppointment.id}`)}
          onKeyDown={e => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate(`/appointments/${primaryAppointment.id}`);
            }
          }}
          className="cursor-pointer rounded-xl focus:outline-none"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <StatusPill status={effectiveStatus ?? primaryAppointment.status} />
            </div>
            {isCheckedIn && effectiveToken !== null ? (
              <div className="text-right">
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted block">
                  Token
                </span>
                <span className="text-[28px] font-extrabold text-primary tabular-nums leading-none">
                  #{String(effectiveToken).padStart(2, '0')}
                </span>
              </div>
            ) : (
              <DoctorAvatar
                id={doctor?.id}
                name={doctor?.name ?? 'Doctor'}
                photoUrl={doctor?.photoUrl}
                size="md"
              />
            )}
          </div>

          <div className="mt-3">
            <h2 className="text-[20px] font-bold text-text leading-snug">
              {doctor?.name ?? 'Clinic Doctor'}
            </h2>
            <p className="text-[14px] text-text-muted mt-0.5">
              {doctor ? `${doctor.speciality} · ` : ''}
              {clinic?.name ?? 'Clinic'}
            </p>
          </div>

          <div className="mt-4 flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-surface-alt text-[14px] font-medium text-text">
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
              <span className="font-bold tabular-nums">{formatWaitLabel(effectiveEstimate)}</span>
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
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
      <div className="flex flex-col gap-6">
        {/* Top Greeting Band (with illustration on the right on desktop/tablet) */}
        <section className="flex items-center justify-between gap-6">
          <div className="min-w-0 max-w-[65ch]">
            <h2 className="text-[24px] lg:text-[32px] font-bold text-text tracking-tight leading-tight">
              {greetingText}
            </h2>
            <p className="text-[16px] text-text-muted mt-1.5">
              {primaryAppointment
                ? `Your ${isMaternity ? 'prenatal ' : ''}visit is scheduled for ${formatVisitDayAndRange(primaryAppointment.startAt, primaryAppointment.endAt, clinic?.timezone).dayText}.`
                : "We're glad you're here."}
            </p>
          </div>
          <div className="hidden md:block shrink-0">
            {isMaternity ? (
              <MaternityCradleIllustration className="w-[180px] h-auto" />
            ) : (
              <HomeHeroIllustration className="w-[180px] h-auto" />
            )}
          </div>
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

        {/* Single column on <1024px (mobile + tablet), 7/12 + 5/12 two-column on desktop (>=1024px) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 flex flex-col gap-5">{renderHero()}</div>

          <aside className="lg:col-span-5 flex flex-col gap-5">
            {tip && (
              <div className="border-t lg:border-t-0 lg:border border-border-subtle lg:rounded-2xl lg:bg-surface lg:p-5 pt-4">
                <Link to="/tips" className="flex items-start gap-3 group">
                  <div className="w-9 h-9 rounded-full bg-accent-bg text-primary flex items-center justify-center shrink-0 mt-0.5">
                    <Icon name="eco" filled className="text-[18px]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] text-text leading-relaxed group-hover:text-primary transition-colors">
                      {tip.text}
                    </p>
                    <span className="text-[13px] font-semibold text-primary mt-1 inline-block">
                      Calm waiting &amp; prep tips →
                    </span>
                  </div>
                </Link>
              </div>
            )}

            {primaryAppointment && (
              <div className="flex items-center">
                <Link
                  to="/book/clinics"
                  className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-primary hover:underline min-h-[44px]"
                >
                  <span>Book another visit</span>
                  <Icon name="chevron_right" className="text-[18px]" />
                </Link>
              </div>
            )}

            {pastOrOtherAppointments.length > 0 && (
              <div className="border-t border-border-subtle pt-4">
                <h3 className="text-[14px] font-bold text-text mb-2">
                  Past &amp; other visits ({pastOrOtherAppointments.length})
                </h3>
                <div className="flex flex-col divide-y divide-border-subtle">
                  {pastOrOtherAppointments.map(appt => {
                    const c = clinicsById[appt.clinicId];
                    const d = doctorsById[appt.doctorId];
                    const fmt = formatVisitDayAndRange(appt.startAt, appt.endAt, c?.timezone);
                    return (
                      <Link
                        key={appt.id}
                        to={`/appointments/${appt.id}`}
                        className="py-3 flex items-center justify-between gap-3 hover:bg-surface-alt/60 rounded-lg px-2 -mx-2 transition-colors min-h-[56px]"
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
              </div>
            )}
          </aside>
        </div>
      </div>
    </PatientLayout>
  );
}
