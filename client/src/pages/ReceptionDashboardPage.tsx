import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { appointmentsApi, queueApi } from '../api/endpoints';
import { QuietQueueIllustration } from '../assets/illustrations';
import {
  AddWalkInSheet,
  CancelEntryOrAppointmentSheet,
  EntryActionMenuSheet,
  NoShowSheet,
  PrioritySheet,
  ReorderSheet,
  SkipSheet,
} from '../components/ReceptionSheets';
import { AlertBanner, BtnPrimary, BtnSecondary, Icon, SkeletonBlock, StatusPill } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useSocket } from '../context/SocketContext';
import type { Appointment, StaffDoctorQueueSnapshot, StaffQueueEntry } from '../types/api';
import { ApiClientError, friendlyErrorMessage } from '../utils/errors';
import { clinicLocalToday, formatSlotTime } from '../utils/time';

function formatReceptionWait(est: StaffQueueEntry['estimate']): string {
  if (!est) return 'Waiting';
  const trimmed = est.label.trim().toLowerCase();
  if (est.estimatedMinutes <= 0 || trimmed === 'now') return 'Next up';
  return `Est. ${est.label}`;
}

export function ReceptionDashboardPage() {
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
  const clinic = clinicsById[clinicId];
  const doctors = doctorsByClinic[clinicId] ?? [];
  const timezone = clinic?.timezone ?? 'Asia/Kolkata';
  const todayLocal = useMemo(() => clinicLocalToday(timezone), [timezone]);

  const [mobileTab, setMobileTab] = useState<'queue' | 'arrivals'>('queue');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>('');
  const [snapshotsByDoctor, setSnapshotsByDoctor] = useState<Record<string, StaffDoctorQueueSnapshot>>({});
  const [arrivals, setArrivals] = useState<Appointment[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [callingNext, setCallingNext] = useState(false);
  const [checkingInId, setCheckingInId] = useState<string | null>(null);

  // Sheet states
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [menuEntry, setMenuEntry] = useState<StaffQueueEntry | null>(null);
  const [priorityEntry, setPriorityEntry] = useState<StaffQueueEntry | null>(null);
  const [skipEntry, setSkipEntry] = useState<StaffQueueEntry | null>(null);
  const [reorderEntry, setReorderEntry] = useState<StaffQueueEntry | null>(null);
  const [noShowEntry, setNoShowEntry] = useState<StaffQueueEntry | null>(null);
  const [cancelTarget, setCancelTarget] = useState<
    | { kind: 'queue'; entry: StaffQueueEntry }
    | { kind: 'appointment'; appointment: Appointment; doctorName: string }
    | null
  >(null);

  const loadDashboard = useCallback(async () => {
    if (!clinicId) return;
    setError(null);
    try {
      await ensureClinics();
      const [docs, queueRes, arrivalsRes] = await Promise.all([
        ensureDoctors(clinicId),
        queueApi.receptionQueue(clinicId),
        appointmentsApi.list({ status: 'booked', from: todayLocal, to: todayLocal, limit: 100 }),
      ]);

      const nextMap: Record<string, StaffDoctorQueueSnapshot> = {};
      for (const snap of queueRes.items) {
        nextMap[snap.doctorId] = snap;
        seedHeldVersion(snap.doctorId, snap.localDate, snap.queueVersion);
      }
      setSnapshotsByDoctor(nextMap);
      setArrivals(
        [...arrivalsRes.items].sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt))
      );

      if (!selectedDoctorId && docs.length > 0) {
        setSelectedDoctorId(docs[0]!.id);
      }
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [clinicId, ensureClinics, ensureDoctors, seedHeldVersion, selectedDoctorId, todayLocal]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard, reconnectTick]);

  // Apply live Socket.IO queue:updated snapshots
  useEffect(() => {
    const entries = Object.values(staffQueueSnapshots);
    if (entries.length === 0) return;
    setSnapshotsByDoctor(prev => {
      const next = { ...prev };
      let changed = false;
      for (const snap of entries) {
        if (snap.localDate !== todayLocal) continue;
        const existing = next[snap.doctorId];
        if (!existing || snap.queueVersion >= existing.queueVersion) {
          next[snap.doctorId] = snap;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [staffQueueSnapshots, todayLocal]);

  const activeDoctor = doctors.find(d => d.id === selectedDoctorId) ?? doctors[0];
  const activeSnapshot = activeDoctor ? snapshotsByDoctor[activeDoctor.id] ?? null : null;
  const delayKey = activeDoctor ? `${activeDoctor.id}:${todayLocal}` : '';
  const activeDelay = delayKey ? staffDoctorDelays[delayKey] : undefined;

  const waitingEntries = useMemo(
    () => (activeSnapshot?.entries ?? []).filter(e => e.status === 'waiting'),
    [activeSnapshot]
  );
  const skippedEntries = useMemo(
    () => (activeSnapshot?.entries ?? []).filter(e => e.status === 'skipped'),
    [activeSnapshot]
  );
  const currentEntry = useMemo(
    () =>
      (activeSnapshot?.entries ?? []).find(e =>
        ['in_consultation', 'called'].includes(e.status)
      ) ?? null,
    [activeSnapshot]
  );

  const filteredArrivals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return arrivals;
    return arrivals.filter(a => {
      const docName = doctors.find(d => d.id === a.doctorId)?.name.toLowerCase() ?? '';
      const time = formatSlotTime(a.startAt, timezone).toLowerCase();
      return (
        docName.includes(q) ||
        a.visitCategory.toLowerCase().includes(q) ||
        (a.reason?.toLowerCase().includes(q) ?? false) ||
        time.includes(q)
      );
    });
  }, [arrivals, doctors, searchQuery, timezone]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(prev => (prev === msg ? null : prev)), 4000);
  };

  const handleCallNext = async () => {
    if (!activeDoctor || !activeSnapshot) return;
    setCallingNext(true);
    setError(null);
    try {
      const res = await queueApi.callNext(activeDoctor.id, activeSnapshot.queueVersion);
      showToast(`Called Token #${String(res.queueEntry.tokenNumber).padStart(2, '0')}.`);
      await loadDashboard();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'QUEUE_CHANGED') {
        showToast('Queue updated just before your tap—refreshing latest order.');
        await loadDashboard();
      } else {
        setError(friendlyErrorMessage(err));
      }
    } finally {
      setCallingNext(false);
    }
  };

  const handleArrivalCheckIn = async (appt: Appointment) => {
    setCheckingInId(appt.id);
    setError(null);
    try {
      const res = await appointmentsApi.checkIn(appt.id);
      showToast(`Checked in · Assigned Token #${String(res.queueEntry.tokenNumber).padStart(2, '0')}.`);
      await loadDashboard();
    } catch (err) {
      setError(friendlyErrorMessage(err, 'checkin'));
    } finally {
      setCheckingInId(null);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const canReorderSelected = (entry: StaffQueueEntry) => {
    const sameBand = waitingEntries.filter(e => e.priority === entry.priority);
    return sameBand.length >= 2;
  };

  const renderArrivalsList = (compact = false) => (
    <div className="flex flex-col gap-3">
      {!compact && (
        <div className="relative flex items-center">
          <Icon
            name="search"
            className="text-[18px] text-text-muted absolute left-3.5 pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Escape') setSearchQuery('');
            }}
            placeholder="Filter by doctor, category, time, or note"
            className="w-full h-11 pl-10 pr-14 rounded-xl bg-surface border border-border-strong text-[14px] text-text focus:border-primary focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 px-2 py-1 text-[11px] font-semibold rounded bg-bg border border-border-subtle text-text-muted cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {filteredArrivals.length === 0 ? (
        <div className="py-6 text-center text-[14px] text-text-muted">
          {arrivals.length === 0
            ? 'All scheduled patients for today have checked in or completed.'
            : 'No booked arrivals match your filter.'}
        </div>
      ) : (
        <div className="flex flex-col divide-y divide-border-subtle">
          {filteredArrivals.map(appt => {
            const doc = doctors.find(d => d.id === appt.doctorId);
            const timeLabel = formatSlotTime(appt.startAt, timezone);
            return (
              <div key={appt.id} className="py-3 flex items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="text-[14px] font-bold text-text tabular-nums">{timeLabel}</span>
                    {appt.lateNoticeMinutes === 10 && (
                      <span className="px-2 py-0.5 rounded bg-warn-bg text-warn-text text-[11px] font-bold">
                        +10m late note
                      </span>
                    )}
                  </div>
                  <p className="text-[14px] font-semibold text-text truncate mt-0.5">
                    {doc?.name ?? 'Doctor'} · <span className="capitalize">{appt.visitCategory.replace('_', ' ')}</span>
                  </p>
                  {appt.reason && (
                    <p className="text-[12px] text-text-muted truncate italic">“{appt.reason}”</p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={checkingInId === appt.id || !navigator.onLine}
                    onClick={() => void handleArrivalCheckIn(appt)}
                    className="h-10 min-h-[44px] px-3 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-[13px] font-bold inline-flex items-center gap-1 shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    <span>{checkingInId === appt.id ? '...' : 'Check in'}</span>
                    <Icon name="chevron_right" className="text-[16px]" />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancel appointment"
                    onClick={() =>
                      setCancelTarget({
                        kind: 'appointment',
                        appointment: appt,
                        doctorName: doc?.name ?? 'Doctor',
                      })
                    }
                    className="w-10 h-11 rounded-xl text-text-muted hover:text-text hover:bg-surface-alt flex items-center justify-center cursor-pointer"
                  >
                    <Icon name="more_horiz" className="text-[20px]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const actionsDisabled = connectionState === 'offline';

  return (
    <div className="min-h-dvh bg-bg text-text flex flex-col">
      {/* Top Clinical Header */}
      <header className="sticky top-0 z-30 bg-surface border-b border-border-subtle pt-safe">
        <div className="max-w-[1120px] mx-auto px-4 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  connectionState === 'connected'
                    ? 'bg-success-text animate-pulse'
                    : 'bg-warn-text'
                }`}
              />
              <span className="text-[12px] font-bold uppercase tracking-wider text-success-text">
                {connectionState === 'connected'
                  ? 'Live'
                  : connectionState === 'reconnecting'
                    ? 'Syncing'
                    : 'Offline'}
              </span>
            </div>
            <span className="text-border-subtle">|</span>
            <h1 className="text-[16px] font-bold text-text truncate">
              Front Desk <span className="font-normal text-text-muted">· {clinic?.name ?? 'Clinic'}</span>
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={actionsDisabled || doctors.length === 0}
              onClick={() => setWalkInOpen(true)}
              className="min-h-[44px] h-10 px-3.5 rounded-xl bg-primary hover:bg-primary-hover text-on-primary text-[14px] font-semibold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <Icon name="add" className="text-[18px]" />
              <span>Walk-in</span>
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

      {/* Main Responsive Workspace: 1 col mobile, 2 col >= 768px */}
      <div className="flex-1 w-full max-w-[1120px] mx-auto flex flex-col md:flex-row">
        {/* Left Panel (Mobile Controls + Tablet Doctor/Arrivals Sidebar) */}
        <aside className="md:w-[360px] lg:w-[380px] md:border-r border-border-subtle bg-bg flex flex-col shrink-0">
          {/* Mobile Segmented Switch */}
          <div className="p-4 border-b border-border-subtle/70 bg-surface/60 md:hidden">
            <div className="bg-bg p-1 rounded-xl grid grid-cols-2 border border-border-subtle">
              <button
                type="button"
                onClick={() => setMobileTab('queue')}
                className={`min-h-[40px] rounded-lg text-[14px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  mobileTab === 'queue' ? 'bg-surface text-primary shadow-sm' : 'text-text-muted'
                }`}
              >
                <span>Live Queue</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileTab('arrivals')}
                className={`min-h-[40px] rounded-lg text-[14px] font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  mobileTab === 'arrivals' ? 'bg-surface text-primary shadow-sm' : 'text-text-muted'
                }`}
              >
                <span>Booked Arrivals</span>
                <span className="px-1.5 py-0.5 text-[11px] rounded-full bg-accent-bg text-accent-text tabular-nums">
                  {arrivals.length}
                </span>
              </button>
            </div>
          </div>

          {/* Doctor Selector Chips (visible on Queue tab or always on md+) */}
          <div className={`px-4 py-3 border-b border-border-subtle/60 ${mobileTab === 'arrivals' ? 'hidden md:block' : ''}`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[12px] font-bold uppercase tracking-wider text-text-muted">
                Select Physician
              </span>
              <span className="text-[12px] text-text-muted tabular-nums">{doctors.length} on duty</span>
            </div>

            <div className="flex md:flex-col gap-2 overflow-x-auto no-scrollbar pb-1 md:pb-0">
              {doctors.map(doc => {
                const snap = snapshotsByDoctor[doc.id];
                const waitingCount = snap?.entries.filter(e => e.status === 'waiting').length ?? 0;
                const selected = activeDoctor?.id === doc.id;
                const dDelay = staffDoctorDelays[`${doc.id}:${todayLocal}`];
                return (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => setSelectedDoctorId(doc.id)}
                    className={`shrink-0 min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-2 text-[14px] transition-all cursor-pointer md:w-full ${
                      selected
                        ? 'bg-primary text-on-primary font-semibold shadow-sm'
                        : 'bg-surface border border-border-subtle text-text hover:border-border-strong font-medium'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          dDelay && dDelay.delayMinutes > 0
                            ? 'bg-amber-400'
                            : selected
                              ? 'bg-emerald-300'
                              : 'bg-success-text'
                        }`}
                      />
                      <span className="truncate">{doc.name}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[12px] font-bold tabular-nums ${
                        selected ? 'bg-white/20 text-white' : 'bg-bg text-text-muted'
                      }`}
                    >
                      {waitingCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tablet-only Booked Arrivals panel */}
          <div className="hidden md:flex flex-col flex-1 p-4 overflow-y-auto">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[12px] font-bold uppercase tracking-wider text-text-muted">
                Booked Arrivals ({arrivals.length})
              </h2>
            </div>
            {renderArrivalsList(false)}
          </div>
        </aside>

        {/* Right / Main Panel */}
        <main className="flex-1 p-4 md:p-6 flex flex-col gap-4 pb-24">
          {toast && <AlertBanner tone="success" message={toast} />}
          {error && (
            <AlertBanner
              tone="danger"
              message={error}
              actionLabel="Retry"
              onAction={() => void loadDashboard()}
            />
          )}
          {connectionState !== 'connected' && (
            <AlertBanner
              tone="warn"
              message={
                connectionState === 'offline'
                  ? 'Offline · Actions paused until reconnected.'
                  : 'Reconnecting to live queue...'
              }
            />
          )}

          {loading ? (
            <div className="flex flex-col gap-3">
              <SkeletonBlock className="h-28 rounded-2xl" />
              <SkeletonBlock className="h-16 rounded-xl" />
              <SkeletonBlock className="h-16 rounded-xl" />
            </div>
          ) : mobileTab === 'arrivals' ? (
            <div className="md:hidden flex flex-col gap-3">
              <h2 className="text-[18px] font-bold text-text">Booked Arrivals ({arrivals.length})</h2>
              {renderArrivalsList(false)}
            </div>
          ) : (
            <>
              {/* Doctor Info Header */}
              {activeDoctor && (
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <h2 className="text-[22px] font-bold text-text leading-tight">
                      {activeDoctor.name}
                    </h2>
                    <p className="text-[14px] text-text-muted mt-0.5 tabular-nums">
                      {activeDoctor.speciality} · {waitingEntries.length} waiting
                      {activeDelay && activeDelay.delayMinutes > 0
                        ? ` · Delayed +${activeDelay.delayMinutes}m`
                        : ''}
                    </p>
                  </div>
                  <span className="text-[12px] font-semibold text-text-muted bg-surface px-2.5 py-1 rounded-lg border border-border-subtle tabular-nums shrink-0">
                    v{activeSnapshot?.queueVersion ?? 0}
                  </span>
                </div>
              )}

              {/* Single Highlighted Container: Current Called / In-Consultation Patient */}
              {currentEntry && (
                <section className="bg-surface rounded-2xl border border-border-subtle p-4 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                        {currentEntry.status === 'in_consultation' ? 'In The Room' : 'Called to Room'}
                      </span>
                    </div>
                    <StatusPill status={currentEntry.status} />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-baseline gap-3 min-w-0">
                      <span className="text-[26px] font-extrabold text-primary tabular-nums">
                        #{String(currentEntry.tokenNumber).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-[18px] font-bold text-text truncate">
                          {currentEntry.displayName ?? 'Patient'}
                        </h3>
                        <p className="text-[13px] text-text-muted">
                          {currentEntry.type === 'walk_in' ? 'Walk-in' : 'Scheduled'}
                          {currentEntry.phone ? ` · ${currentEntry.phone}` : ''}
                        </p>
                      </div>
                    </div>

                    {currentEntry.status === 'called' && (
                      <button
                        type="button"
                        aria-label={`Actions for ${currentEntry.displayName ?? 'patient'}`}
                        onClick={() => setMenuEntry(currentEntry)}
                        className="w-11 h-11 rounded-xl text-text-muted hover:text-text hover:bg-surface-alt flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Icon name="more_vert" className="text-[20px]" />
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* Queue Rows Directly on Background with Thin Dividers */}
              {waitingEntries.length === 0 && skippedEntries.length === 0 ? (
                <div className="py-10 text-center flex flex-col items-center gap-3 border-t border-border-subtle">
                  <p className="text-[15px] text-text-muted">
                    No patients in {activeDoctor?.name ?? 'this doctor'}&apos;s waiting queue right now.
                  </p>
                  <div className="flex flex-wrap gap-2 justify-center">
                    <BtnSecondary
                      onClick={() => setWalkInOpen(true)}
                      className="w-auto px-5"
                    >
                      + Add walk-in
                    </BtnSecondary>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col">
                  <div className="flex items-center justify-between pb-2 px-1">
                    <span className="text-[12px] font-bold uppercase tracking-wider text-text-muted">
                      Upcoming in queue
                    </span>
                    <span className="text-[12px] text-text-muted">
                      Priority → Effective time → Token
                    </span>
                  </div>

                  <div className="divide-y divide-border-subtle border-y border-border-subtle">
                    {waitingEntries.map(entry => (
                      <div
                        key={entry.id}
                        className="py-3.5 px-1 flex items-center justify-between gap-3 hover:bg-surface/50 transition-colors min-h-[60px]"
                      >
                        <button
                          type="button"
                          onClick={() => setMenuEntry(entry)}
                          className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-baseline gap-1.5 shrink-0">
                            <span className="text-[14px] font-bold text-text-muted w-4 tabular-nums">
                              {entry.position ?? '-'}
                            </span>
                            <span className="text-[16px] font-extrabold text-text tabular-nums">
                              #{String(entry.tokenNumber).padStart(2, '0')}
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[16px] font-semibold text-text truncate">
                                {entry.displayName ?? 'Patient'}
                              </span>
                              {entry.priority && (
                                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-danger-bg text-danger-text">
                                  Priority
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-surface text-text-muted border border-border-subtle">
                                {entry.type === 'walk_in' ? 'Walk-in' : 'Scheduled'}
                              </span>
                            </div>
                            <p className="text-[12px] text-text-muted mt-0.5 tabular-nums">
                              {entry.estimate ? `Est. ${entry.estimate.label}` : 'Waiting'}
                              {entry.phone ? ` · ${entry.phone}` : ''}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          aria-label={`Actions for ${entry.displayName ?? 'patient'}`}
                          onClick={() => setMenuEntry(entry)}
                          className="w-11 h-11 rounded-xl text-text-muted hover:text-text hover:bg-surface flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Icon name="more_vert" className="text-[20px]" />
                        </button>
                      </div>
                    ))}

                    {skippedEntries.map(entry => (
                      <div
                        key={entry.id}
                        className="py-3.5 px-1 flex items-center justify-between gap-3 opacity-65 min-h-[56px]"
                      >
                        <button
                          type="button"
                          onClick={() => setMenuEntry(entry)}
                          className="flex items-center gap-3.5 min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-baseline gap-1.5 shrink-0">
                            <span className="text-[14px] font-bold text-text-muted w-4">-</span>
                            <span className="text-[16px] font-bold text-text tabular-nums">
                              #{String(entry.tokenNumber).padStart(2, '0')}
                            </span>
                          </div>
                          <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                            <span className="text-[15px] font-semibold text-text-muted line-through truncate">
                              {entry.displayName ?? 'Patient'}
                            </span>
                            <StatusPill status="skipped" />
                          </div>
                        </button>
                        <button
                          type="button"
                          aria-label={`Actions for ${entry.displayName ?? 'patient'}`}
                          onClick={() => setMenuEntry(entry)}
                          className="w-11 h-11 rounded-xl text-text-muted hover:text-text hover:bg-surface flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Icon name="more_vert" className="text-[20px]" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Call Next Primary CTA when doctor is free and waiting list is non-empty */}
              {!currentEntry && waitingEntries.length > 0 && activeDoctor && (
                <div className="pt-2">
                  <BtnPrimary
                    loading={callingNext}
                    loadingText="Calling next..."
                    disabled={actionsDisabled}
                    onClick={() => void handleCallNext()}
                  >
                    <span>
                      Call Next: #{String(waitingEntries[0]!.tokenNumber).padStart(2, '0')}{' '}
                      {waitingEntries[0]!.displayName ?? 'Patient'}
                    </span>
                    <Icon name="arrow_forward" className="text-[20px]" />
                  </BtnPrimary>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Reception Bottom Sheets */}
      {clinicId && (
        <AddWalkInSheet
          open={walkInOpen}
          onClose={() => setWalkInOpen(false)}
          clinicId={clinicId}
          doctors={doctors}
          initialDoctorId={activeDoctor?.id ?? ''}
          snapshotsByDoctorId={snapshotsByDoctor}
          onSuccess={(docId, tokenNum, pName) => {
            setWalkInOpen(false);
            setSelectedDoctorId(docId);
            showToast(
              `Token #${String(tokenNum).padStart(2, '0')} (${pName}) added to queue.`
            );
            void loadDashboard();
          }}
        />
      )}

      <EntryActionMenuSheet
        entry={menuEntry}
        onClose={() => setMenuEntry(null)}
        canReorder={menuEntry ? canReorderSelected(menuEntry) : false}
        onSelectAction={action => {
          const target = menuEntry;
          setMenuEntry(null);
          if (!target) return;
          if (action === 'priority') setPriorityEntry(target);
          else if (action === 'skip') setSkipEntry(target);
          else if (action === 'reorder') setReorderEntry(target);
          else if (action === 'no_show') setNoShowEntry(target);
          else if (action === 'cancel') setCancelTarget({ kind: 'queue', entry: target });
        }}
      />

      <PrioritySheet
        entry={priorityEntry}
        onClose={() => setPriorityEntry(null)}
        onSuccess={msg => {
          setPriorityEntry(null);
          showToast(msg);
          void loadDashboard();
        }}
      />

      <SkipSheet
        entry={skipEntry}
        onClose={() => setSkipEntry(null)}
        onSuccess={msg => {
          setSkipEntry(null);
          showToast(msg);
          void loadDashboard();
        }}
      />

      <ReorderSheet
        entry={reorderEntry}
        snapshot={activeSnapshot}
        onClose={() => setReorderEntry(null)}
        onQueueChanged={loadDashboard}
        onSuccess={msg => {
          setReorderEntry(null);
          showToast(msg);
          void loadDashboard();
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
        onSuccess={msg => {
          setNoShowEntry(null);
          showToast(msg);
          void loadDashboard();
        }}
      />

      <CancelEntryOrAppointmentSheet
        target={cancelTarget}
        onClose={() => setCancelTarget(null)}
        onSuccess={msg => {
          setCancelTarget(null);
          showToast(msg);
          void loadDashboard();
        }}
      />
    </div>
  );
}
