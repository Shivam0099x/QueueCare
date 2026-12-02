import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { appointmentsApi, experienceApi, queueApi } from '../api/endpoints';
import { PatientLayout } from '../components/PatientLayout';
import {
  AlertBanner,
  BtnPrimary,
  EmptyCalmIllustration,
  Icon,
  SkeletonBlock,
  StatusPill,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { useSocket } from '../context/SocketContext';
import type { Appointment, PatientQueueSnapshot, TipItem } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';
import { isWithinCheckInWindow, ordinalPosition } from '../utils/time';

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.25);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // ignore browser autoplay restriction
  }
}

export function LiveQueuePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, resolvedTheme } = useAuth();
  const { clinicsById, doctorsById, ensureClinics, ensureDoctors } = useCatalog();
  const {
    connectionState,
    latestQueuePositions,
    latestDoctorDelays,
    calledAlert,
    dismissCalledAlert,
    lastAppointmentUpdate,
    reconnectTick,
    seedHeldVersion,
  } = useSocket();

  const paramAppointmentId = searchParams.get('appointmentId');

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [snapshot, setSnapshot] = useState<PatientQueueSnapshot | null>(null);
  const [tip, setTip] = useState<TipItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [acknowledgedCall, setAcknowledgedCall] = useState(false);

  const loadSnapshot = useCallback(async () => {
    setError(null);
    try {
      await ensureClinics();
      let targetAppt: Appointment | null = null;

      if (paramAppointmentId) {
        const res = await appointmentsApi.get(paramAppointmentId);
        targetAppt = res.appointment;
      } else {
        const list = await appointmentsApi.list({ limit: 20 });
        targetAppt =
          list.items.find(a => ['checked_in', 'in_consultation'].includes(a.status)) ??
          list.items.find(a => a.status === 'booked') ??
          null;
      }

      setAppointment(targetAppt);
      if (!targetAppt) {
        setSnapshot(null);
        return;
      }

      await ensureDoctors(targetAppt.clinicId).catch(() => []);
      const [qSnap, tipsRes] = await Promise.all([
        queueApi.myQueue(targetAppt.id),
        experienceApi.tips('waiting', targetAppt.id).catch(() => ({ items: [] })),
      ]);

      setSnapshot(qSnap);
      seedHeldVersion(qSnap.doctorId, qSnap.localDate, qSnap.queueVersion);
      setTip(tipsRes.items[0] ?? null);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [ensureClinics, ensureDoctors, paramAppointmentId, seedHeldVersion]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot, reconnectTick]);

  // Apply live appointment updates
  useEffect(() => {
    if (!lastAppointmentUpdate || !appointment) return;
    if (lastAppointmentUpdate.appointmentId !== appointment.id) return;
    setAppointment(prev => (prev ? { ...prev, status: lastAppointmentUpdate.status } : prev));
    if (['completed', 'cancelled', 'no_show'].includes(lastAppointmentUpdate.status)) {
      void loadSnapshot();
    }
  }, [appointment, lastAppointmentUpdate, loadSnapshot]);

  // Play gentle chime on patient:called
  useEffect(() => {
    if (calledAlert) {
      setAcknowledgedCall(false);
      playGentleChime();
    }
  }, [calledAlert]);

  const liveEvent = appointment ? latestQueuePositions[appointment.id] : undefined;
  const activeSnap: PatientQueueSnapshot | null =
    snapshot && liveEvent && liveEvent.queueVersion >= snapshot.queueVersion
      ? {
          ...snapshot,
          queueVersion: liveEvent.queueVersion,
          tokenNumber: liveEvent.tokenNumber,
          status: liveEvent.status,
          position: liveEvent.position,
          estimate: liveEvent.estimate,
        }
      : snapshot;

  const delayKey = activeSnap ? `${activeSnap.doctorId}:${activeSnap.localDate}` : '';
  const delayNotice = delayKey ? latestDoctorDelays[delayKey] : undefined;

  const clinic = appointment ? clinicsById[appointment.clinicId] : undefined;
  const doctor = appointment ? doctorsById[appointment.doctorId] : undefined;
  const firstName = user?.name.split(/\s+/)[0] ?? 'there';

  const status = activeSnap?.status ?? appointment?.status;
  const isCalled = status === 'called' || (calledAlert && calledAlert.appointmentId === appointment?.id);
  const isInConsultation = status === 'in_consultation';
  const isWaiting = status === 'waiting' || status === 'checked_in' || status === 'skipped';
  const isBookedOnly = appointment?.status === 'booked' && activeSnap?.position === null && activeSnap?.tokenNumber === null;
  const isCompleted = status === 'completed' || status === 'done';
  const isMaternity =
    resolvedTheme === 'maternity' || appointment?.visitCategory === 'pregnancy';

  const displayEstimate = delayNotice?.estimate ?? activeSnap?.estimate ?? null;

  return (
    <PatientLayout
      title="Live Queue"
      rightSlot={
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-success-bg border border-success-text/20">
          <span
            className={`w-2 h-2 rounded-full ${
              connectionState === 'connected' ? 'bg-success-text animate-pulse' : 'bg-warn-text'
            }`}
          />
          <span className="text-[11px] font-bold uppercase tracking-wider text-success-text">
            {connectionState === 'connected' ? 'Live' : connectionState === 'reconnecting' ? 'Syncing' : 'Offline'}
          </span>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {appointment && (
          <div className="flex items-center justify-between text-[13px] text-text-muted">
            <span className="truncate">
              {clinic?.name ?? 'Clinic'} · {doctor?.name ?? 'Doctor'}
            </span>
            <Link
              to={`/appointments/${appointment.id}`}
              className="font-semibold text-primary hover:underline shrink-0 ml-2"
            >
              Visit details
            </Link>
          </div>
        )}

        {delayNotice && (
          <AlertBanner
            tone="warn"
            message={delayNotice.message}
          />
        )}

        {error && (
          <AlertBanner
            tone="danger"
            message={error}
            actionLabel="Refresh now"
            onAction={() => void loadSnapshot()}
          />
        )}

        {loading ? (
          <SkeletonBlock className="h-[220px] rounded-2xl" />
        ) : !appointment || !activeSnap ? (
          <section className="py-8 text-center flex flex-col items-center gap-4">
            <EmptyCalmIllustration />
            <h2 className="text-[20px] font-bold text-text">You&apos;re not in a live queue right now</h2>
            <p className="text-[15px] text-text-muted max-w-[300px]">
              Once you book and check in for a visit, your token and live wait estimate appear here automatically.
            </p>
            <div className="w-full max-w-[260px]">
              <BtnPrimary onClick={() => navigate('/book/clinics')}>Book a visit</BtnPrimary>
            </div>
          </section>
        ) : isBookedOnly ? (
          /* Variant: Check-in required (honesty rule: never fabricate position before check-in) */
          <section className="bg-surface rounded-2xl border border-border-subtle p-6 shadow-sm text-center flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-accent-bg text-primary flex items-center justify-center">
              <Icon name="how_to_reg" className="text-[26px]" />
            </div>
            <div>
              <h2 className="text-[20px] font-bold text-text">Check in when you arrive</h2>
              <p className="text-[14px] text-text-muted mt-1">
                Your live queue position and wait estimate appear right after you check in at the clinic.
              </p>
            </div>
            {isWithinCheckInWindow(appointment.startAt).open ? (
              <BtnPrimary onClick={() => navigate(`/appointments/${appointment.id}/check-in`)}>
                Check in now
              </BtnPrimary>
            ) : (
              <BtnPrimary onClick={() => navigate(`/appointments/${appointment.id}`)}>
                View visit details
              </BtnPrimary>
            )}
          </section>
        ) : isCompleted ? (
          <section className="bg-surface rounded-2xl border border-border-subtle p-6 shadow-sm text-center flex flex-col items-center gap-4">
            <StatusPill status="completed" />
            <h2 className="text-[20px] font-bold text-text">Your visit is complete</h2>
            <p className="text-[14px] text-text-muted">
              Thank you for visiting today, {firstName}. We&apos;d love to know how your visit felt.
            </p>
            <BtnPrimary onClick={() => navigate(`/appointments/${appointment.id}/feedback`)}>
              Share quick feedback
            </BtnPrimary>
          </section>
        ) : (
          /* Main Live Queue Hero Surface (reserved min-height prevents CLS) */
          <section
            aria-live={isCalled ? 'assertive' : 'polite'}
            className={`bg-surface rounded-2xl p-5 shadow-sm min-h-[220px] flex flex-col justify-between transition-colors ${
              isCalled
                ? 'border-2 border-success-text bg-success-bg/20'
                : 'border border-border-subtle'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-text-muted block mb-1">
                  Your Token
                </span>
                <div className="text-[44px] font-extrabold leading-none text-primary tabular-nums tracking-tight">
                  {activeSnap.tokenNumber !== null
                    ? `#${String(activeSnap.tokenNumber).padStart(2, '0')}`
                    : '—'}
                </div>
              </div>
              <StatusPill status={isCalled ? 'called' : status ?? 'waiting'} />
            </div>

            {isCalled ? (
              <div className="mt-4 flex flex-col gap-3">
                <div>
                  <h2 className="text-[22px] font-bold text-text leading-tight">
                    It&apos;s your turn, {firstName}!
                  </h2>
                  <p className="text-[15px] text-text-muted mt-1">
                    {calledAlert?.message ?? `Please head to ${doctor?.name ?? "your doctor"}'s room now.`}
                  </p>
                </div>
                {!acknowledgedCall && (
                  <BtnPrimary
                    onClick={() => {
                      setAcknowledgedCall(true);
                      dismissCalledAlert();
                    }}
                  >
                    <Icon name="check_circle" filled className="text-[20px]" />
                    <span>I&apos;m heading in</span>
                  </BtnPrimary>
                )}
              </div>
            ) : isInConsultation ? (
              <div className="mt-4">
                <h2 className="text-[20px] font-bold text-text">In consultation</h2>
                <p className="text-[14px] text-text-muted mt-1">
                  You&apos;re currently with {doctor?.name ?? 'your doctor'}. Take your time.
                </p>
              </div>
            ) : (
              <>
                <div className="my-4 h-px bg-border-subtle" />
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <div className="text-[20px] font-bold text-text tabular-nums">
                      {activeSnap.position !== null ? `${ordinalPosition(activeSnap.position)} in line` : '—'}
                    </div>
                    <div className="text-[13px] text-text-muted font-medium">
                      {activeSnap.position === 1
                        ? "You're next up"
                        : activeSnap.position && activeSnap.position > 1
                          ? `${activeSnap.position - 1} ahead of you`
                          : 'Queue position'}
                    </div>
                  </div>
                  <div className="border-l border-border-subtle pl-4">
                    <div className="text-[20px] font-bold text-text tabular-nums">
                      {displayEstimate?.label ?? 'Calculating...'}
                    </div>
                    <div className="text-[13px] text-text-muted font-medium">Estimated wait</div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-1.5 text-[12px] text-text-muted">
                  <Icon name="sync" className="text-[15px] text-primary shrink-0" />
                  <span>
                    Updates automatically — a guide only, it may shift slightly.
                  </span>
                </div>
              </>
            )}
          </section>
        )}

        {/* Calm Waiting Tip Strip (collapses when called so urgent alert leads) */}
        {isWaiting && !isCalled && (isMaternity || tip) && (
          <>
            <div className="h-px bg-border-subtle" />
            {isMaternity ? (
              <section className="flex flex-col items-center text-center px-2 gap-3">
                <div className="w-14 h-14 rounded-full bg-accent-bg border border-primary/20 flex items-center justify-center text-primary shadow-sm">
                  <svg
                    className="w-7 h-7"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 14c0 4.418 3.582 8 8 8s8-3.582 8-8" />
                    <path d="M3 19a10 10 0 0 0 18 0" />
                    <path d="M4 14a8 8 0 0 1 8-8v8" />
                  </svg>
                </div>
                <p className="text-[15px] leading-relaxed text-text font-medium max-w-[310px]">
                  {tip?.text ??
                    `Take a comfortable seat and sip some water. We'll alert you here as soon as ${doctor?.name ?? 'your doctor'} is ready.`}
                </p>
                <Link
                  to="/tips"
                  className="w-full h-12 rounded-xl border border-primary bg-accent-bg text-accent-text font-semibold text-[15px] flex items-center justify-center gap-2 hover:opacity-95 transition"
                >
                  <Icon name="spa" className="text-[18px]" />
                  <span>Open pregnancy and breathing tips</span>
                </Link>
              </section>
            ) : (
              tip && (
                <section className="flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full bg-accent-bg text-primary flex items-center justify-center shrink-0 mt-0.5">
                      <Icon name="spa" filled className="text-[18px]" />
                    </div>
                    <p className="text-[15px] text-text leading-relaxed">{tip.text}</p>
                  </div>
                  <Link
                    to="/tips"
                    className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-primary hover:underline pl-11"
                  >
                    <span>Open calm waiting &amp; 30s breathing pause</span>
                    <Icon name="arrow_forward" className="text-[16px]" />
                  </Link>
                </section>
              )
            )}
          </>
        )}
      </div>
    </PatientLayout>
  );
}
