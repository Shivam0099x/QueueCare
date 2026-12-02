import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DateTime } from 'luxon';
import { appointmentsApi, queueApi } from '../api/endpoints';
import { QuietQueueIllustration } from '../assets/illustrations';
import {
  EntryActionMenuSheet,
  NoShowSheet,
  PrioritySheet,
  ReorderSheet,
  SkipSheet,
} from '../components/ReceptionSheets';
import { ActionSheet, AlertBanner, BtnPrimary, BtnSecondary, Icon, SkeletonBlock, StatusPill } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useSocket } from '../context/SocketContext';
import type { Appointment, StaffDoctorQueueSnapshot, StaffQueueEntry } from '../types/api';
import { ApiClientError, friendlyErrorMessage } from '../utils/errors';
import { clinicLocalToday, formatSlotTime, formatWaitLabel } from '../utils/time';

export function DoctorDashboardPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { clinicsById, doctorsByClinic, ensureClinics, ensureDoctors } = useCatalog();
  const {
    connectionState,
    staffQueueSnapshots,
    staffDoctorDelays,
    reconnectTick,
    seedHeldVersion,
  } = useSocket();

  const clinicId = user?.clinicId ?? '';
  const doctorId = user?.doctorId ?? '';
  const clinic = clinicsById[clinicId];
  const doctor = (doctorsByClinic[clinicId] ?? []).find(d => d.id === doctorId);
  const timezone = clinic?.timezone ?? 'Asia/Kolkata';
  const todayLocal = useMemo(() => clinicLocalToday(timezone), [timezone]);

  const [snapshot, setSnapshot] = useState<StaffDoctorQueueSnapshot | null>(null);
  const [appointmentsById, setAppointmentsById] = useState<Record<string, Appointment>>({});
  const [delayMinutes, setDelayMinutes] = useState<number>(0);
  const [breakUntil, setBreakUntil] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedToast, setCompletedToast] = useState<string | null>(null);

  // Elapsed timers for called / in_consultation
  const [calledAtMs, setCalledAtMs] = useState<number | null>(null);
  const [startedAtMs, setStartedAtMs] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const seenStatusKeyRef = useRef<string>('');

  // Sheets
  const [statusSheetOpen, setStatusSheetOpen] = useState(false);
  const [draftDelay, setDraftDelay] = useState<number>(0);
  const [draftBreakMin, setDraftBreakMin] = useState<number>(0);
  const [savingStatus, setSavingStatus] = useState(false);

  const [menuEntry, setMenuEntry] = useState<StaffQueueEntry | null>(null);
  const [priorityEntry, setPriorityEntry] = useState<StaffQueueEntry | null>(null);
  const [skipEntry, setSkipEntry] = useState<StaffQueueEntry | null>(null);
  const [reorderEntry, setReorderEntry] = useState<StaffQueueEntry | null>(null);
  const [noShowEntry, setNoShowEntry] = useState<StaffQueueEntry | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadQueue = useCallback(async () => {
    if (!doctorId) {
      setLoading(false);
      return;
    }
    setError(null);
    try {
      await ensureClinics();
      if (clinicId) await ensureDoctors(clinicId).catch(() => []);
      const snap = await queueApi.doctorQueue(doctorId);
      setSnapshot(snap);
      seedHeldVersion(snap.doctorId, snap.localDate, snap.queueVersion);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [clinicId, doctorId, ensureClinics, ensureDoctors, seedHeldVersion]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue, reconnectTick]);

  // Apply live Socket.IO queue:updated
  useEffect(() => {
    if (!doctorId) return;
    const key = `${doctorId}:${todayLocal}`;
    const live = staffQueueSnapshots[key];
    if (live && (!snapshot || live.queueVersion >= snapshot.queueVersion)) {
      setSnapshot(live);
    }
  }, [doctorId, snapshot, staffQueueSnapshots, todayLocal]);

  // Apply live Socket.IO doctor:delay
  useEffect(() => {
    if (!doctorId) return;
    const d = staffDoctorDelays[`${doctorId}:${todayLocal}`];
    if (d) {
      setDelayMinutes(d.delayMinutes);
      setBreakUntil(d.breakUntil);
    }
  }, [doctorId, staffDoctorDelays, todayLocal]);

  const waitingEntries = useMemo(
    () => (snapshot?.entries ?? []).filter(e => e.status === 'waiting'),
    [snapshot]
  );
  const skippedEntries = useMemo(
    () => (snapshot?.entries ?? []).filter(e => e.status === 'skipped'),
    [snapshot]
  );
  const currentEntry = useMemo(
    () =>
      (snapshot?.entries ?? []).find(e => ['in_consultation', 'called'].includes(e.status)) ?? null,
    [snapshot]
  );

  const heroEntry = currentEntry ?? waitingEntries[0] ?? null;

  // Hydrate appointment details (visitCategory, reason, startAt) for hero entry & waiting list
  useEffect(() => {
    const ids = (snapshot?.entries ?? [])
      .map(e => e.appointmentId)
      .filter((id): id is string => Boolean(id && !appointmentsById[id]));
    if (ids.length === 0) return;

    let cancelled = false;
    (async () => {
      const results = await Promise.all(
        ids.slice(0, 6).map(id => appointmentsApi.get(id).then(r => r.appointment).catch(() => null))
      );
      if (cancelled) return;
      setAppointmentsById(prev => {
        const next = { ...prev };
        for (const a of results) {
          if (a) next[a.id] = a;
        }
        return next;
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [appointmentsById, snapshot?.entries]);

  // Track client-side elapsed timer when entering called or in_consultation
  useEffect(() => {
    if (!currentEntry) {
      seenStatusKeyRef.current = '';
      setCalledAtMs(null);
      setStartedAtMs(null);
      return;
    }
    const statusKey = `${currentEntry.id}:${currentEntry.status}`;
    if (seenStatusKeyRef.current !== statusKey) {
      seenStatusKeyRef.current = statusKey;
      if (currentEntry.status === 'called') {
        setCalledAtMs(Date.now());
      } else if (currentEntry.status === 'in_consultation') {
        setStartedAtMs(prev => prev ?? Date.now());
      }
    }
  }, [currentEntry]);

  const handleCallNext = async () => {
    if (!doctorId || !snapshot) return;
    setActionBusy(true);
    setError(null);
    setCompletedToast(null);
    try {
      await queueApi.callNext(doctorId, snapshot.queueVersion);
      setCalledAtMs(Date.now());
      await loadQueue();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'QUEUE_CHANGED') {
        setError('Queue updated just before your tap—refreshing latest order.');
        await loadQueue();
      } else {
        setError(friendlyErrorMessage(err));
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleStartConsultation = async () => {
    if (!currentEntry) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await queueApi.startConsultation(currentEntry.id);
      setStartedAtMs(Date.parse(res.queueEntry.startedAt));
      await loadQueue();
    } catch (err) {
      setError(friendlyErrorMessage(err));
      await loadQueue();
    } finally {
      setActionBusy(false);
    }
  };

  const handleCompleteConsultation = async () => {
    if (!currentEntry) return;
    setActionBusy(true);
    setError(null);
    try {
      const res = await queueApi.completeConsultation(currentEntry.id);
      const tokenStr = `#${String(currentEntry.tokenNumber).padStart(2, '0')}`;
      setCompletedToast(
        `Completed Token ${tokenStr} (${res.queueEntry.actualDurationMinutes} min). Wait estimates updated.`
      );
      setStartedAtMs(null);
      setCalledAtMs(null);
      await loadQueue();
    } catch (err) {
      setError(friendlyErrorMessage(err));
      await loadQueue();
    } finally {
      setActionBusy(false);
    }
  };

  const openStatusSheet = () => {
    setDraftDelay(delayMinutes);
    setDraftBreakMin(0);
    setStatusSheetOpen(true);
  };

  const handleSaveStatus = async (clearAll = false) => {
    if (!doctorId) return;
    setSavingStatus(true);
    setError(null);
    try {
      const payload = clearAll
        ? { delayMinutes: 0, breakUntil: null }
        : {
            delayMinutes: draftDelay,
            breakUntil:
              draftBreakMin === 0
                ? null
                : new Date(Date.now() + draftBreakMin * 60_000).toISOString(),
          };
      const res = await queueApi.setDoctorStatus(doctorId, payload);
      setDelayMinutes(res.delayMinutes);
      setBreakUntil(res.breakUntil);
      setStatusSheetOpen(false);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSavingStatus(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const avgMinutes =
    waitingEntries[0]?.estimate?.averageDurationMinutes ?? doctor?.defaultDurationMinutes ?? 15;
  const formattedToday = DateTime.fromISO(todayLocal, { zone: timezone }).toFormat('ccc, d MMM');
  const heroAppt = heroEntry?.appointmentId ? appointmentsById[heroEntry.appointmentId] : undefined;

  const isCalled = currentEntry?.status === 'called';
  const isConsulting = currentEntry?.status === 'in_consultation';

  const calledSeconds = calledAtMs ? Math.max(0, Math.floor((nowMs - calledAtMs) / 1000)) : 0;
  const calledElapsedStr = `${String(Math.floor(calledSeconds / 60)).padStart(2, '0')}:${String(
    calledSeconds % 60
  ).padStart(2, '0')} elapsed`;
  const consultElapsedMin = startedAtMs
    ? Math.max(0, Math.floor((nowMs - startedAtMs) / 60_000))
    : 0;

  const hasActiveBreak = Boolean(breakUntil && Date.parse(breakUntil) > nowMs);
  const statusChipText = hasActiveBreak
    ? `Break until ${formatSlotTime(breakUntil!, timezone)}`
    : delayMinutes > 0
      ? `Delayed +${delayMinutes}m`
      : 'On time';

  const actionsDisabled = connectionState === 'offline' || actionBusy;

  const canReorderEntry = (entry: StaffQueueEntry) =>
    waitingEntries.filter(e => e.priority === entry.priority).length >= 2;

  return (
    <div className="min-h-dvh bg-bg text-text flex flex-col">
      {/* Top Clinical Consultation Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-border-subtle pt-safe">
        <div className="max-w-[1080px] mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                connectionState === 'connected'
                  ? 'bg-success-text ring-4 ring-success-bg'
                  : 'bg-warn-text ring-4 ring-warn-bg'
              }`}
            />
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted leading-tight">
                {connectionState === 'connected'
                  ? 'Live Consultation'
                  : connectionState === 'reconnecting'
                    ? 'Reconnecting...'
                    : 'Offline'}
              </div>
              <h1 className="text-[16px] font-bold text-text truncate leading-snug">
                {doctor?.name ?? user?.name}{' '}
                <span className="text-text-muted font-normal text-[13px]">· {formattedToday}</span>
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={openStatusSheet}
              className={`min-h-[38px] px-3 py-1.5 rounded-full border text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                hasActiveBreak || delayMinutes > 0
                  ? 'bg-warn-bg border-warn-text/20 text-warn-text'
                  : 'bg-success-bg border-success-text/20 text-success-text'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  hasActiveBreak || delayMinutes > 0 ? 'bg-warn-text' : 'bg-success-text'
                }`}
              />
              <span>{statusChipText}</span>
              <Icon name="expand_more" className="text-[16px]" />
            </button>

            <button
              type="button"
              aria-label="Sign out"
              onClick={() => void handleLogout()}
              className="w-11 h-11 rounded-xl text-text-muted hover:text-text hover:bg-surface-alt flex items-center justify-center cursor-pointer"
            >
              <Icon name="logout" className="text-[20px]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Layout: 1 col mobile, 2 col >= 768px (420px left hero + fluid right queue) */}
      <div className="flex-1 w-full max-w-[1080px] mx-auto px-4 pt-4 pb-28 md:pb-8 flex flex-col md:flex-row gap-6">
        {/* Left Column: Toast + Hero Card + Primary CTA */}
        <div className="md:w-[420px] shrink-0 flex flex-col gap-4">
          {completedToast && <AlertBanner tone="success" message={completedToast} />}
          {error && (
            <AlertBanner
              tone="danger"
              message={error}
              actionLabel="Refresh"
              onAction={() => void loadQueue()}
            />
          )}

          {loading ? (
            <SkeletonBlock className="h-56 rounded-2xl" />
          ) : !doctorId ? (
            <AlertBanner
              tone="warn"
              message="No doctor profile is linked to this account yet."
            />
          ) : !heroEntry ? (
            <section className="bg-surface rounded-2xl border border-border-subtle p-6 text-center flex flex-col items-center gap-3 shadow-sm">
              <div className="w-12 h-12 rounded-full bg-bg text-text-muted flex items-center justify-center">
                <Icon name="event_available" className="text-[24px]" />
              </div>
              <h2 className="text-[18px] font-bold text-text">No patients waiting right now</h2>
              <p className="text-[14px] text-text-muted">
                New check-ins and walk-ins appear here live without refreshing.
              </p>
              <BtnSecondary onClick={openStatusSheet} className="mt-1">
                Delay / Break status
              </BtnSecondary>
            </section>
          ) : (
            <section
              className={`bg-surface rounded-2xl p-4 shadow-sm flex flex-col gap-3 transition-colors ${
                isCalled
                  ? 'border-2 border-success-text'
                  : isConsulting
                    ? 'border-2 border-primary'
                    : 'border border-border-subtle'
              }`}
            >
              {/* Top status row */}
              <div className="flex items-center justify-between gap-2">
                {isCalled ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-bold bg-success-bg text-success-text">
                    <span className="w-2 h-2 rounded-full bg-success-text animate-pulse" />
                    Called · Patient notified
                  </span>
                ) : isConsulting ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[12px] font-bold bg-primary text-on-primary">
                    <span className="w-2 h-2 rounded-full bg-on-primary animate-pulse" />
                    In consultation
                  </span>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-accent-bg text-accent-text text-[11px] font-bold uppercase tracking-wider rounded">
                      NEXT UP
                    </span>
                    <span className="text-[12px] text-text-muted font-medium">Ready to call</span>
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  {isConsulting && (
                    <span className="text-[12px] font-bold text-primary bg-accent-bg px-2.5 py-1 rounded-md tabular-nums">
                      Elapsed: {String(consultElapsedMin).padStart(2, '0')} min
                    </span>
                  )}
                  {isCalled && (
                    <button
                      type="button"
                      aria-label="Called patient options"
                      onClick={() => setMenuEntry(heroEntry)}
                      className="w-10 h-10 rounded-xl text-text-muted hover:text-text hover:bg-bg flex items-center justify-center cursor-pointer"
                    >
                      <Icon name="more_horiz" className="text-[20px]" />
                    </button>
                  )}
                </div>
              </div>

              {/* Token & Patient Name */}
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="text-[24px] font-extrabold text-primary tabular-nums leading-none">
                  Token #{String(heroEntry.tokenNumber).padStart(2, '0')}
                </span>
                <span className="text-text-muted font-semibold">·</span>
                <h2 className="text-[20px] font-bold text-text leading-tight">
                  {heroEntry.displayName ?? 'Patient'}
                </h2>
              </div>

              {/* Metadata & Badges */}
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-text-muted">
                {heroEntry.priority && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-danger-bg text-danger-text">
                    Priority
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-bg border border-border-subtle text-text-muted">
                  {heroEntry.type === 'walk_in' ? 'Walk-in' : 'Scheduled'}
                </span>
                {heroAppt && (
                  <>
                    <span className="capitalize font-medium text-text">
                      {heroAppt.visitCategory.replace('_', ' ')}
                    </span>
                    <span>·</span>
                    <span className="tabular-nums">
                      {formatSlotTime(heroAppt.startAt, timezone)}
                    </span>
                  </>
                )}
              </div>

              {/* Visit Note if present */}
              {heroAppt?.reason && (
                <div className="bg-bg border border-border-subtle rounded-xl p-3 flex items-start gap-2 text-[13px]">
                  <Icon name="description" className="text-[17px] text-primary shrink-0 mt-0.5" />
                  <p className="text-text leading-snug">
                    <span className="font-semibold text-text-muted">Visit note: </span>
                    {heroAppt.reason}
                  </p>
                </div>
              )}

              {/* Footer confirmation line for Called / In Consultation */}
              {isCalled && (
                <div className="pt-2 border-t border-border-subtle/70 flex items-center justify-between text-[12px] text-text-muted">
                  <span className="flex items-center gap-1 text-success-text font-semibold">
                    <Icon name="check" className="text-[15px]" />
                    Patient notified live
                  </span>
                  <span className="tabular-nums font-medium">{calledElapsedStr}</span>
                </div>
              )}

              {isConsulting && startedAtMs && (
                <div className="pt-2 border-t border-border-subtle/70 flex items-center justify-between text-[12px] text-text-muted">
                  <span className="flex items-center gap-1 text-success-text font-semibold">
                    <Icon name="check" className="text-[15px]" />
                    Consultation active
                  </span>
                  <span className="tabular-nums">
                    Started at {DateTime.fromMillis(startedAtMs).setZone(timezone).toFormat('hh:mm a')}
                  </span>
                </div>
              )}
            </section>
          )}

          {/* Desktop/Tablet Inline Primary CTA */}
          {heroEntry && (
            <div className="hidden md:block">
              {isConsulting ? (
                <button
                  type="button"
                  disabled={actionsDisabled}
                  onClick={() => void handleCompleteConsultation()}
                  className="w-full min-h-[48px] h-12 rounded-xl bg-success-text hover:opacity-95 text-white font-bold text-[16px] flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  <span>{actionBusy ? 'Completing...' : 'Complete consultation'}</span>
                  <Icon name="check" className="text-[20px]" />
                </button>
              ) : isCalled ? (
                <BtnPrimary
                  loading={actionBusy}
                  loadingText="Starting..."
                  disabled={actionsDisabled}
                  onClick={() => void handleStartConsultation()}
                >
                  <span>Start consultation</span>
                  <Icon name="arrow_forward" className="text-[20px]" />
                </BtnPrimary>
              ) : (
                <BtnPrimary
                  loading={actionBusy}
                  loadingText={`Calling #${String(heroEntry.tokenNumber).padStart(2, '0')}...`}
                  disabled={actionsDisabled}
                  onClick={() => void handleCallNext()}
                >
                  <span>
                    Call next patient (#{String(heroEntry.tokenNumber).padStart(2, '0')})
                  </span>
                  <Icon name="arrow_forward" className="text-[20px]" />
                </BtnPrimary>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Waiting Queue Feed */}
        <section className="flex-1 flex flex-col">
          <div className="flex items-center justify-between pb-2 px-1">
            <h2 className="text-[15px] font-bold text-text">
              Waiting next ({waitingEntries.length})
            </h2>
            <span className="text-[13px] text-text-muted tabular-nums">
              Avg consultation: {avgMinutes} min
            </span>
          </div>

          {loading ? (
            <div className="flex flex-col gap-2">
              <SkeletonBlock className="h-16 rounded-xl" />
              <SkeletonBlock className="h-16 rounded-xl" />
            </div>
          ) : waitingEntries.length === 0 && skippedEntries.length === 0 ? (
            <p className="py-8 text-center text-[14px] text-text-muted border-t border-border-subtle">
              No additional patients waiting in line.
            </p>
          ) : (
            <div className="divide-y divide-border-subtle border-y border-border-subtle">
              {waitingEntries.map(entry => {
                const appt = entry.appointmentId ? appointmentsById[entry.appointmentId] : undefined;
                return (
                  <div
                    key={entry.id}
                    className="py-3.5 px-1 flex items-center justify-between gap-3 min-h-[60px]"
                  >
                    <button
                      type="button"
                      onClick={() => setMenuEntry(entry)}
                      className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <span className="text-[13px] font-bold text-text-muted w-4 text-center tabular-nums shrink-0">
                        {entry.position ?? '-'}
                      </span>
                      <span className="text-[16px] font-bold text-primary tabular-nums shrink-0">
                        #{String(entry.tokenNumber).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[15px] font-bold text-text truncate">
                            {entry.displayName ?? 'Patient'}
                          </span>
                          {entry.priority && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-danger-bg text-danger-text">
                              Priority
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded text-[11px] font-medium bg-surface border border-border-subtle text-text-muted">
                            {entry.type === 'walk_in'
                              ? 'Walk-in'
                              : appt
                                ? appt.visitCategory.replace('_', ' ')
                                : 'Scheduled'}
                          </span>
                        </div>
                        <p className="text-[12px] text-text-muted mt-0.5 tabular-nums">
                          {appt
                            ? `Scheduled ${formatSlotTime(appt.startAt, timezone)}`
                            : 'Walk-in'}
                          {entry.estimate ? ` · ${entry.estimate.label}` : ''}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={`Actions for ${entry.displayName ?? 'patient'}`}
                      onClick={() => setMenuEntry(entry)}
                      className="w-11 h-11 rounded-xl text-text-muted hover:text-text hover:bg-surface flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Icon name="more_horiz" className="text-[20px]" />
                    </button>
                  </div>
                );
              })}

              {skippedEntries.map(entry => (
                <div
                  key={entry.id}
                  className="py-3 px-1 flex items-center justify-between gap-3 opacity-65"
                >
                  <button
                    type="button"
                    onClick={() => setMenuEntry(entry)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <span className="text-[13px] font-bold text-text-muted w-4 text-center">-</span>
                    <span className="text-[15px] font-bold text-text-muted tabular-nums">
                      #{String(entry.tokenNumber).padStart(2, '0')}
                    </span>
                    <span className="text-[14px] font-semibold text-text-muted line-through truncate">
                      {entry.displayName ?? 'Patient'}
                    </span>
                    <StatusPill status="skipped" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Actions for ${entry.displayName ?? 'patient'}`}
                    onClick={() => setMenuEntry(entry)}
                    className="w-11 h-11 rounded-xl text-text-muted hover:text-text hover:bg-surface flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Icon name="more_horiz" className="text-[20px]" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Mobile Sticky Bottom CTA */}
      {heroEntry && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-md border-t border-border-subtle px-4 py-3 pb-safe">
          <div className="max-w-[560px] mx-auto">
            {isConsulting ? (
              <button
                type="button"
                disabled={actionsDisabled}
                onClick={() => void handleCompleteConsultation()}
                className="w-full min-h-[48px] h-12 rounded-xl bg-success-text hover:opacity-95 text-white font-bold text-[16px] flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <span>{actionBusy ? 'Completing...' : 'Complete consultation'}</span>
                <Icon name="check" className="text-[20px]" />
              </button>
            ) : isCalled ? (
              <BtnPrimary
                loading={actionBusy}
                loadingText="Starting..."
                disabled={actionsDisabled}
                onClick={() => void handleStartConsultation()}
              >
                <span>Start consultation</span>
                <Icon name="arrow_forward" className="text-[20px]" />
              </BtnPrimary>
            ) : (
              <BtnPrimary
                loading={actionBusy}
                loadingText={`Calling #${String(heroEntry.tokenNumber).padStart(2, '0')}...`}
                disabled={actionsDisabled}
                onClick={() => void handleCallNext()}
              >
                <span>
                  Call next patient (#{String(heroEntry.tokenNumber).padStart(2, '0')})
                </span>
                <Icon name="arrow_forward" className="text-[20px]" />
              </BtnPrimary>
            )}
          </div>
        </div>
      )}

      {/* Delay / Break Sheet (C5) */}
      <ActionSheet
        open={statusSheetOpen}
        onClose={() => setStatusSheetOpen(false)}
        title="Delay or break"
      >
        <div className="flex flex-col gap-5">
          <div>
            <span className="block text-[14px] font-bold text-text mb-2.5">
              Running behind by
            </span>
            <div className="grid grid-cols-3 gap-2">
              {[0, 10, 15, 30, 45].map(m => {
                const selected = draftDelay === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDraftDelay(m)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-[14px] font-semibold flex items-center justify-center gap-1 cursor-pointer tabular-nums transition-colors ${
                      selected
                        ? 'border-2 border-primary bg-accent-bg text-primary font-bold'
                        : 'border-border-strong/50 bg-surface text-text hover:border-primary'
                    }`}
                  >
                    {selected && <Icon name="check" className="text-[16px]" />}
                    <span>{m === 0 ? 'On time' : `+${m} min`}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-[14px] font-bold text-text mb-2.5">
              Taking a break
            </span>
            <div className="flex flex-col gap-2">
              {[
                { label: 'No break', hint: hasActiveBreak ? 'Clear break' : 'Active', val: 0 },
                {
                  label: `15 min (until ${DateTime.now().plus({ minutes: 15 }).setZone(timezone).toFormat('h:mm a')})`,
                  hint: 'Short pause',
                  val: 15,
                },
                {
                  label: `30 min (until ${DateTime.now().plus({ minutes: 30 }).setZone(timezone).toFormat('h:mm a')})`,
                  hint: 'Lunch / rounds',
                  val: 30,
                },
              ].map(opt => {
                const selected = draftBreakMin === opt.val;
                return (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setDraftBreakMin(opt.val)}
                    className={`min-h-[44px] px-4 py-2.5 rounded-xl border text-[14px] font-semibold flex items-center justify-between text-left cursor-pointer tabular-nums transition-colors ${
                      selected
                        ? 'border-2 border-primary bg-accent-bg text-primary font-bold'
                        : 'border-border-strong/50 bg-surface text-text hover:border-primary'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {selected && <Icon name="check" className="text-[16px]" />}
                      <span>{opt.label}</span>
                    </span>
                    <span className="text-[12px] font-medium text-text-muted">{opt.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl p-3.5 bg-warn-bg border border-warn-text/20 flex items-start gap-2.5">
            <Icon name="warning" className="text-[20px] text-warn-text shrink-0 mt-0.5" />
            <p className="text-[13px] font-medium text-warn-text leading-snug">
              <span className="font-bold">
                {waitingEntries.length} waiting {waitingEntries.length === 1 ? 'patient' : 'patients'}
              </span>{' '}
              will get a kind delay update with refreshed wait times.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <BtnPrimary
              loading={savingStatus}
              loadingText="Updating & notifying..."
              onClick={() => void handleSaveStatus(false)}
            >
              <span>Update and notify patients</span>
              <Icon name="arrow_forward" className="text-[18px]" />
            </BtnPrimary>
            <button
              type="button"
              disabled={savingStatus}
              onClick={() => void handleSaveStatus(true)}
              className="min-h-[44px] text-[14px] font-semibold text-primary hover:underline cursor-pointer"
            >
              Reset to on time
            </button>
          </div>
        </div>
      </ActionSheet>

      {/* Row Action Sheets (authorized for doctor: priority, skip, reorder, no-show) */}
      <EntryActionMenuSheet
        entry={menuEntry}
        onClose={() => setMenuEntry(null)}
        canReorder={menuEntry ? canReorderEntry(menuEntry) : false}
        canCancel={false}
        onSelectAction={action => {
          const target = menuEntry;
          setMenuEntry(null);
          if (!target) return;
          if (action === 'priority') setPriorityEntry(target);
          else if (action === 'skip') setSkipEntry(target);
          else if (action === 'reorder') setReorderEntry(target);
          else if (action === 'no_show') setNoShowEntry(target);
        }}
      />

      <PrioritySheet
        entry={priorityEntry}
        onClose={() => setPriorityEntry(null)}
        onSuccess={() => {
          setPriorityEntry(null);
          void loadQueue();
        }}
      />

      <SkipSheet
        entry={skipEntry}
        onClose={() => setSkipEntry(null)}
        onSuccess={() => {
          setSkipEntry(null);
          void loadQueue();
        }}
      />

      <ReorderSheet
        entry={reorderEntry}
        snapshot={snapshot}
        onClose={() => setReorderEntry(null)}
        onQueueChanged={loadQueue}
        onSuccess={() => {
          setReorderEntry(null);
          void loadQueue();
        }}
      />

      <NoShowSheet
        entry={noShowEntry}
        onClose={() => setNoShowEntry(null)}
        onSwitchToSkip={() => {
          const target = noShowEntry;
          setNoShowEntry(null);
          if (target) setSkipEntry(target);
        }}
        onSuccess={() => {
          setNoShowEntry(null);
          void loadQueue();
        }}
      />
    </div>
  );
}
