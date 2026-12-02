import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { appointmentsApi } from '../api/endpoints';
import { PatientLayout } from '../components/PatientLayout';
import {
  AlertBanner,
  BtnPrimary,
  DoctorAvatar,
  Icon,
  SkeletonBlock,
  StatusPill,
} from '../components/ui';
import { CancelVisitSheet, RunningLateSheet } from '../components/VisitSheets';
import { useCatalog } from '../context/CatalogContext';
import { useSocket } from '../context/SocketContext';
import type { Appointment } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';
import { formatVisitDayAndRange, isWithinCheckInWindow } from '../utils/time';

const CATEGORY_LABELS: Record<Appointment['visitCategory'], string> = {
  general: 'General consultation',
  pregnancy: 'Pregnancy & maternity',
  child: 'Child care',
  follow_up: 'Follow-up visit',
  other: 'Other visit',
};

export function AppointmentDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { clinicsById, doctorsById, ensureClinics, ensureDoctors } = useCatalog();
  const { lastAppointmentUpdate } = useSocket();

  const navState = location.state as { justBooked?: boolean; rescheduled?: boolean } | null;

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [lateOpen, setLateOpen] = useState(false);
  const [banner, setBanner] = useState<string | null>(
    navState?.justBooked
      ? 'Your appointment is confirmed! Check-in opens 60 minutes before your visit.'
      : navState?.rescheduled
        ? 'Your visit has been moved to the new time.'
        : null
  );

  const loadAppointment = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [res] = await Promise.all([appointmentsApi.get(id), ensureClinics()]);
      setAppointment(res.appointment);
      await ensureDoctors(res.appointment.clinicId).catch(() => []);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [ensureClinics, ensureDoctors, id]);

  useEffect(() => {
    void loadAppointment();
  }, [loadAppointment]);

  useEffect(() => {
    if (!lastAppointmentUpdate || lastAppointmentUpdate.appointmentId !== id) return;
    setAppointment(prev =>
      prev
        ? {
            ...prev,
            status: lastAppointmentUpdate.status,
            slotId: lastAppointmentUpdate.slotId,
            startAt: lastAppointmentUpdate.startAt,
            endAt: lastAppointmentUpdate.endAt,
          }
        : prev
    );
  }, [id, lastAppointmentUpdate]);

  const clinic = appointment ? clinicsById[appointment.clinicId] : undefined;
  const doctor = appointment ? doctorsById[appointment.doctorId] : undefined;

  const canRunningLate =
    appointment?.status === 'booked' &&
    !appointment.lateNoticeMinutes &&
    Date.parse(appointment.startAt) > Date.now();
  const canReschedule = appointment?.status === 'booked';
  const canCancel = appointment?.status === 'booked'; // per RULES.md patient self-cancel is booked only

  const hasOverflowActions = Boolean(canRunningLate || canReschedule || canCancel);

  const renderPrimaryAction = (fullWidth = false) => {
    if (!appointment) return null;
    if (appointment.status === 'booked' && isWithinCheckInWindow(appointment.startAt).open) {
      return (
        <BtnPrimary
          fullWidthOnDesktop={fullWidth}
          onClick={() => navigate(`/appointments/${appointment.id}/check-in`)}
        >
          <span>Check in now</span>
          <Icon name="arrow_forward" className="text-[20px]" />
        </BtnPrimary>
      );
    }
    if (appointment.status === 'booked' && !isWithinCheckInWindow(appointment.startAt).open) {
      return (
        <BtnPrimary fullWidthOnDesktop={fullWidth} onClick={() => navigate('/tips')}>
          <span>View prep &amp; calming tips</span>
          <Icon name="arrow_forward" className="text-[20px]" />
        </BtnPrimary>
      );
    }
    if (appointment.status === 'checked_in' || appointment.status === 'in_consultation') {
      return (
        <BtnPrimary
          fullWidthOnDesktop={fullWidth}
          onClick={() => navigate(`/queue?appointmentId=${appointment.id}`)}
        >
          <span>Open live queue</span>
          <Icon name="arrow_forward" className="text-[20px]" />
        </BtnPrimary>
      );
    }
    if (appointment.status === 'completed') {
      return (
        <BtnPrimary
          fullWidthOnDesktop={fullWidth}
          onClick={() => navigate(`/appointments/${appointment.id}/feedback`)}
        >
          <span>Rate your visit</span>
          <Icon name="arrow_forward" className="text-[20px]" />
        </BtnPrimary>
      );
    }
    if (appointment.status === 'cancelled' || appointment.status === 'no_show') {
      return (
        <BtnPrimary
          fullWidthOnDesktop={fullWidth}
          onClick={() =>
            navigate(`/book/clinics/${appointment.clinicId}/doctors/${appointment.doctorId}/slots`)
          }
        >
          <span>Book a new time</span>
          <Icon name="arrow_forward" className="text-[20px]" />
        </BtnPrimary>
      );
    }
    return null;
  };

  return (
    <PatientLayout
      title="Visit Details"
      showBack
      onBack={() => navigate('/home')}
      hideTabs
      rightSlot={
        hasOverflowActions ? (
          <div className="relative">
            <button
              type="button"
              aria-label="Manage visit"
              onClick={() => setMenuOpen(o => !o)}
              className="w-11 h-11 rounded-full flex items-center justify-center text-text hover:bg-surface-alt cursor-pointer"
            >
              <Icon name="more_vert" className="text-[22px]" />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 mt-1 w-56 rounded-xl bg-surface border border-border-subtle shadow-lg p-1.5 z-50">
                  {canRunningLate && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setLateOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-[14px] font-medium text-text hover:bg-surface-alt cursor-pointer"
                    >
                      <Icon name="schedule" className="text-[18px] text-primary" />
                      <span>Running 10 min late</span>
                    </button>
                  )}
                  {canReschedule && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        navigate(`/appointments/${appointment!.id}/reschedule`);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-[14px] font-medium text-text hover:bg-surface-alt cursor-pointer"
                    >
                      <Icon name="event_repeat" className="text-[18px] text-primary" />
                      <span>Reschedule</span>
                    </button>
                  )}
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setCancelOpen(true);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-[14px] font-medium text-danger-text hover:bg-danger-bg cursor-pointer"
                    >
                      <Icon name="event_busy" className="text-[18px]" />
                      <span>Cancel visit</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <span />
        )
      }
    >
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 flex flex-col gap-4">
            <SkeletonBlock className="h-48 rounded-2xl" />
            <SkeletonBlock className="h-24 rounded-xl" />
          </div>
          <SkeletonBlock className="hidden lg:block lg:col-span-5 h-56 rounded-2xl" />
        </div>
      ) : error || !appointment ? (
        <div className="flex flex-col gap-4 py-6 max-w-[560px]">
          <AlertBanner tone="danger" message={error ?? 'We could not find that appointment.'} />
          <BtnPrimary onClick={() => navigate('/home')}>Back to Home</BtnPrimary>
        </div>
      ) : (
        <div className="flex flex-col gap-5 pb-20 md:pb-8">
          {banner && <AlertBanner tone="success" message={banner} />}

          {appointment.lateNoticeMinutes === 10 && appointment.status === 'booked' && (
            <AlertBanner
              tone="info"
              message="10-min late notice sent — we've noted you're on your way."
            />
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left column (details) */}
            <div className="lg:col-span-7 flex flex-col gap-5">
              {/* Hero Summary Surface */}
              <section className="bg-surface rounded-2xl border border-border-subtle p-5 shadow-sm flex flex-col gap-4">
                <div className="flex items-center justify-between gap-2">
                  <StatusPill status={appointment.status} />
                  {appointment.rescheduleHistory && appointment.rescheduleHistory.length > 0 && (
                    <span className="text-[12px] font-medium text-text-muted">
                      Rescheduled ({appointment.rescheduleHistory.length})
                    </span>
                  )}
                </div>

                {(() => {
                  const { dayText, timeRange } = formatVisitDayAndRange(
                    appointment.startAt,
                    appointment.endAt,
                    clinic?.timezone
                  );
                  return (
                    <div>
                      <h2 className="text-[20px] font-bold text-text tabular-nums">
                        {dayText} · {timeRange}
                      </h2>
                    </div>
                  );
                })()}

                <div className="flex items-center gap-3 pt-1">
                  <DoctorAvatar
                    id={doctor?.id}
                    name={doctor?.name ?? 'Doctor'}
                    photoUrl={doctor?.photoUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-[16px] font-bold text-text truncate">
                      {doctor?.name ?? 'Clinic Doctor'}
                    </p>
                    <p className="text-[14px] text-text-muted truncate">
                      {doctor?.speciality ?? 'Consultation'}
                    </p>
                  </div>
                </div>

                {appointment.status === 'booked' && (() => {
                  const win = isWithinCheckInWindow(appointment.startAt);
                  return (
                    <div className="bg-accent-bg text-accent-text rounded-xl p-3 flex items-start gap-2.5 text-[13px]">
                      <Icon name="schedule" filled className="text-[18px] text-primary shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">
                          {win.open ? 'Check-in is open now' : 'Check-in opens 60 mins before visit'}
                        </p>
                        <p className="opacity-90 mt-0.5">
                          {win.open
                            ? 'Tap Check in now once you arrive at the clinic.'
                            : win.tooEarly
                              ? `Available starting at ${win.opensAtText}.`
                              : 'Please speak with clinic reception for late arrival assistance.'}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </section>

              {/* Flat Detail Rows directly on background */}
              <div className="flex flex-col divide-y divide-border-subtle">
                <div className="py-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-text-muted block">
                      Clinic
                    </span>
                    <p className="text-[16px] font-semibold text-text mt-0.5">
                      {clinic?.name ?? 'Clinic'}
                    </p>
                    {clinic?.address && (
                      <p className="text-[14px] text-text-muted mt-0.5">{clinic.address}</p>
                    )}
                  </div>
                  {clinic?.contactPhone && (
                    <a
                      href={`tel:${clinic.contactPhone}`}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface border border-border-subtle text-primary text-[13px] font-semibold min-h-[44px]"
                    >
                      <Icon name="call" filled className="text-[17px]" />
                      <span>Call</span>
                    </a>
                  )}
                </div>

                <div className="py-4 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-text-muted block">
                      Visit category
                    </span>
                    <p className="text-[15px] font-semibold text-text mt-0.5">
                      {CATEGORY_LABELS[appointment.visitCategory]}
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-surface-alt text-[13px] font-medium text-text">
                    In-person
                  </span>
                </div>

                {appointment.reason && (
                  <div className="py-4">
                    <span className="text-[12px] font-semibold uppercase tracking-wider text-text-muted block">
                      Your note for the doctor
                    </span>
                    <p className="mt-1.5 p-3 rounded-xl bg-surface border border-border-subtle text-[14px] text-text italic">
                      “{appointment.reason}”
                    </p>
                  </div>
                )}

                {hasOverflowActions && (
                  <div className="py-4 flex flex-wrap gap-4 lg:hidden">
                    {canRunningLate && (
                      <button
                        type="button"
                        onClick={() => setLateOpen(true)}
                        className="text-[14px] font-semibold text-primary hover:underline cursor-pointer min-h-[44px]"
                      >
                        Running 10 min late?
                      </button>
                    )}
                    {canReschedule && (
                      <Link
                        to={`/appointments/${appointment.id}/reschedule`}
                        className="text-[14px] font-semibold text-primary hover:underline inline-flex items-center min-h-[44px]"
                      >
                        Reschedule
                      </Link>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => setCancelOpen(true)}
                        className="text-[14px] font-semibold text-danger-text hover:underline cursor-pointer min-h-[44px]"
                      >
                        Cancel visit
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Desktop Right Actions Panel */}
            <aside className="hidden md:flex lg:col-span-5 flex-col gap-4 bg-surface rounded-2xl border border-border-subtle p-5 shadow-sm lg:sticky lg:top-24">
              <div>
                <h3 className="text-[16px] font-bold text-text">Visit actions</h3>
                <p className="text-[13px] text-text-muted mt-0.5">
                  Check in when you arrive or update this booking.
                </p>
              </div>

              {renderPrimaryAction(true)}

              {hasOverflowActions && (
                <div className="pt-3 border-t border-border-subtle flex flex-col gap-2">
                  {canRunningLate && (
                    <button
                      type="button"
                      onClick={() => setLateOpen(true)}
                      className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-[14px] font-semibold text-primary hover:bg-accent-bg cursor-pointer transition-colors"
                    >
                      <Icon name="schedule" className="text-[18px]" />
                      <span>Running 10 min late?</span>
                    </button>
                  )}
                  {canReschedule && (
                    <Link
                      to={`/appointments/${appointment.id}/reschedule`}
                      className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-[14px] font-semibold text-primary hover:bg-accent-bg transition-colors"
                    >
                      <Icon name="event_repeat" className="text-[18px]" />
                      <span>Reschedule visit</span>
                    </Link>
                  )}
                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setCancelOpen(true)}
                      className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-[14px] font-semibold text-danger-text hover:bg-danger-bg cursor-pointer transition-colors"
                    >
                      <Icon name="event_busy" className="text-[18px]" />
                      <span>Cancel visit</span>
                    </button>
                  )}
                </div>
              )}
            </aside>
          </div>
        </div>
      )}

      {/* Contextual Mobile Sticky Bottom Bar */}
      {appointment && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-bg/95 backdrop-blur-md border-t border-border-subtle px-4 py-3 pb-safe">
          <div className="max-w-[560px] mx-auto">{renderPrimaryAction(true)}</div>
        </div>
      )}

      {appointment && (
        <>
          <CancelVisitSheet
            open={cancelOpen}
            onClose={() => setCancelOpen(false)}
            appointment={appointment}
            clinic={clinic}
            doctor={doctor}
            onCancelled={cancelledAt => {
              setCancelOpen(false);
              setAppointment(prev => (prev ? { ...prev, status: 'cancelled', cancelledAt } : prev));
              setBanner('Your visit has been cancelled and the slot has been released.');
            }}
            onReschedule={() => navigate(`/appointments/${appointment.id}/reschedule`)}
          />
          <RunningLateSheet
            open={lateOpen}
            onClose={() => setLateOpen(false)}
            appointment={appointment}
            clinic={clinic}
            onSent={() => {
              setLateOpen(false);
              setAppointment(prev => (prev ? { ...prev, lateNoticeMinutes: 10 } : prev));
              setBanner("Got it — we've shared a 10-minute heads-up with the clinic. Travel safely.");
            }}
            onReschedule={() => navigate(`/appointments/${appointment.id}/reschedule`)}
          />
        </>
      )}
    </PatientLayout>
  );
}
