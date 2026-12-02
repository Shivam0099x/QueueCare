import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { appointmentsApi } from '../api/endpoints';
import { CheckInIllustration } from '../assets/illustrations';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnPrimary, Icon, SkeletonBlock } from '../components/ui';
import { RunningLateSheet } from '../components/VisitSheets';
import { useCatalog } from '../context/CatalogContext';
import type { Appointment } from '../types/api';
import { ApiClientError, friendlyErrorMessage } from '../utils/errors';
import { formatSlotTime } from '../utils/time';

export function CheckInPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { clinicsById, doctorsById, ensureClinics, ensureDoctors } = useCatalog();

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lateOpen, setLateOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [res] = await Promise.all([appointmentsApi.get(id), ensureClinics()]);
      setAppointment(res.appointment);
      await ensureDoctors(res.appointment.clinicId).catch(() => []);
      if (res.appointment.status === 'checked_in' || res.appointment.status === 'in_consultation') {
        navigate(`/queue?appointmentId=${res.appointment.id}`, { replace: true });
      }
    } catch (err) {
      setError(friendlyErrorMessage(err, 'checkin'));
    } finally {
      setLoading(false);
    }
  }, [ensureClinics, ensureDoctors, id, navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  const clinic = appointment ? clinicsById[appointment.clinicId] : undefined;
  const doctor = appointment ? doctorsById[appointment.doctorId] : undefined;

  const handleCheckIn = async () => {
    if (!appointment) return;
    setSubmitting(true);
    setError(null);
    try {
      await appointmentsApi.checkIn(appointment.id);
      navigate(`/queue?appointmentId=${appointment.id}`, { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'ALREADY_CHECKED_IN') {
        navigate(`/queue?appointmentId=${appointment.id}`, { replace: true });
        return;
      }
      setError(friendlyErrorMessage(err, 'checkin'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PatientLayout title="Check In" showBack hideTabs maxWidthClass="max-w-[600px]">
      {loading ? (
        <SkeletonBlock className="h-64 rounded-2xl" />
      ) : !appointment ? (
        <AlertBanner tone="danger" message={error ?? 'Appointment not found.'} />
      ) : (
        <div className="flex flex-col items-center gap-5 pt-2 pb-24 md:pb-8">
          <CheckInIllustration className="w-24 h-24 md:w-28 md:h-28" />

          <div className="text-center max-w-[360px]">
            <h2 className="text-[24px] font-bold text-text leading-tight">Ready to check in?</h2>
            <p className="text-[15px] text-text-muted mt-1.5">
              Let reception know you are here so your doctor can prepare your room.
            </p>
          </div>

          {error && (
            <div className="w-full">
              <AlertBanner tone="danger" message={error} />
            </div>
          )}

          {/* Single Hero Card */}
          <section className="w-full bg-surface rounded-2xl border border-border-subtle p-5 shadow-sm flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-accent-bg text-primary flex items-center justify-center shrink-0">
                  <Icon name="stethoscope" className="text-[24px]" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[17px] font-bold text-text truncate">
                    {doctor?.name ?? 'Clinic Doctor'}
                  </h3>
                  <p className="text-[14px] text-text-muted truncate">
                    {clinic?.name ?? 'Clinic'}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-alt text-[13px] font-semibold tabular-nums text-text shrink-0">
                <Icon name="schedule" className="text-[15px] text-primary" />
                {formatSlotTime(appointment.startAt, clinic?.timezone)}
              </span>
            </div>

            <div className="rounded-xl bg-accent-bg text-accent-text p-3.5 flex items-start gap-2.5 text-[14px]">
              <Icon name="check_circle" filled className="text-[19px] text-primary shrink-0 mt-0.5" />
              <p className="font-medium leading-snug">
                You&apos;ll receive your live token number and estimated wait right away.
              </p>
            </div>
          </section>

          <div className="flex items-center gap-2 text-[13px] text-text-muted text-center">
            <Icon name="pin_drop" className="text-[17px] shrink-0" />
            <span>Only tap when you&apos;ve arrived or are just stepping inside.</span>
          </div>

          {/* Inline desktop actions */}
          <div className="hidden md:flex flex-col items-center gap-3 pt-2 w-full">
            <BtnPrimary
              loading={submitting}
              loadingText="Assigning your token..."
              disabled={!navigator.onLine}
              onClick={() => void handleCheckIn()}
            >
              <span>Check in now</span>
              <Icon name="arrow_forward" className="text-[20px]" />
            </BtnPrimary>
            {appointment.status === 'booked' &&
              !appointment.lateNoticeMinutes &&
              Date.parse(appointment.startAt) > Date.now() && (
                <button
                  type="button"
                  onClick={() => setLateOpen(true)}
                  className="text-[14px] font-semibold text-primary hover:underline inline-flex items-center gap-1 min-h-[36px] cursor-pointer"
                >
                  <span>Running 10 min late?</span>
                  <Icon name="arrow_forward" className="text-[16px]" />
                </button>
              )}
          </div>
        </div>
      )}

      {appointment && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-bg/95 backdrop-blur-md border-t border-border-subtle px-4 py-3 pb-safe">
          <div className="max-w-[560px] mx-auto flex flex-col items-center gap-2">
            {appointment.status === 'booked' &&
              !appointment.lateNoticeMinutes &&
              Date.parse(appointment.startAt) > Date.now() && (
                <button
                  type="button"
                  onClick={() => setLateOpen(true)}
                  className="text-[14px] font-semibold text-primary hover:underline inline-flex items-center gap-1 min-h-[36px] cursor-pointer"
                >
                  <span>Running 10 min late?</span>
                  <Icon name="arrow_forward" className="text-[16px]" />
                </button>
              )}
            <BtnPrimary
              loading={submitting}
              loadingText="Assigning your token..."
              disabled={!navigator.onLine}
              onClick={() => void handleCheckIn()}
            >
              <span>Check in now</span>
              <Icon name="arrow_forward" className="text-[20px]" />
            </BtnPrimary>
          </div>
        </div>
      )}

      {appointment && (
        <RunningLateSheet
          open={lateOpen}
          onClose={() => setLateOpen(false)}
          appointment={appointment}
          clinic={clinic}
          onSent={() => {
            setLateOpen(false);
            setAppointment(prev => (prev ? { ...prev, lateNoticeMinutes: 10 } : prev));
          }}
          onReschedule={() => navigate(`/appointments/${appointment.id}/reschedule`)}
        />
      )}
    </PatientLayout>
  );
}
