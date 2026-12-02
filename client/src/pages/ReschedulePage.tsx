import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { DateTime } from 'luxon';
import { appointmentsApi, discoveryApi } from '../api/endpoints';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnPrimary, BtnSecondary, DoctorAvatar, Icon, SkeletonBlock } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import type { Appointment, Slot } from '../types/api';
import { ApiClientError, friendlyErrorMessage } from '../utils/errors';
import {
  clinicLocalDateRange,
  formatDateChip,
  formatSlotTime,
  formatVisitDayAndRange,
  slotPeriod,
} from '../utils/time';

export function ReschedulePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { clinicsById, doctorsById, ensureClinics, ensureDoctors } = useCatalog();

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const clinic = appointment ? clinicsById[appointment.clinicId] : undefined;
  const doctor = appointment ? doctorsById[appointment.doctorId] : undefined;
  const timezone = clinic?.timezone ?? 'Asia/Kolkata';

  const { from, to, dates } = useMemo(() => clinicLocalDateRange(14, timezone), [timezone]);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [apptRes] = await Promise.all([appointmentsApi.get(id), ensureClinics()]);
      const appt = apptRes.appointment;
      setAppointment(appt);
      await ensureDoctors(appt.clinicId).catch(() => []);
      const slotsRes = await discoveryApi.listSlots(appt.doctorId, from, to);
      setSlots(slotsRes.items.filter(s => s.id !== appt.slotId));
    } catch (err) {
      setError(friendlyErrorMessage(err, 'reschedule'));
    } finally {
      setLoading(false);
    }
  }, [ensureClinics, ensureDoctors, from, id, to]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const slotsByDate = useMemo(() => {
    const map: Record<string, Slot[]> = {};
    for (const d of dates) map[d] = [];
    for (const s of slots) {
      const localDate = DateTime.fromISO(s.startAt, { zone: 'utc' }).setZone(timezone).toISODate()!;
      if (!map[localDate]) map[localDate] = [];
      map[localDate].push(s);
    }
    return map;
  }, [dates, slots, timezone]);

  useEffect(() => {
    if (!selectedDate && dates.length > 0) {
      const firstOpen = dates.find(d => (slotsByDate[d]?.length ?? 0) > 0) ?? dates[0]!;
      setSelectedDate(firstOpen);
    }
  }, [dates, selectedDate, slotsByDate]);

  const daySlots = slotsByDate[selectedDate] ?? [];

  const handleConfirm = async () => {
    if (!appointment || !selectedSlot) return;
    setSubmitting(true);
    setError(null);
    try {
      await appointmentsApi.reschedule(appointment.id, selectedSlot.id, idempotencyKey);
      navigate(`/appointments/${appointment.id}`, {
        replace: true,
        state: { rescheduled: true },
      });
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'SLOT_TAKEN') {
        setError(friendlyErrorMessage(err, 'reschedule'));
        setSelectedSlot(null);
        setIdempotencyKey(crypto.randomUUID());
        const refreshed = await discoveryApi.listSlots(appointment.doctorId, from, to).catch(() => null);
        if (refreshed) setSlots(refreshed.items.filter(s => s.id !== appointment.slotId));
      } else {
        setError(friendlyErrorMessage(err, 'reschedule'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PatientLayout title="Pick a new time" showBack hideTabs maxWidthClass="max-w-[840px]">
      {loading ? (
        <div className="flex flex-col gap-4">
          <SkeletonBlock className="h-24 rounded-2xl" />
          <SkeletonBlock className="h-48 rounded-2xl" />
        </div>
      ) : !appointment ? (
        <AlertBanner tone="danger" message={error ?? 'Appointment not found.'} />
      ) : (
        <div className="flex flex-col gap-5 pb-20 md:pb-8">
          {/* Current appointment safety banner */}
          <div className="rounded-xl bg-accent-bg border border-primary/15 p-3.5 flex items-start gap-2.5 text-accent-text">
            <Icon name="verified_user" filled className="text-[20px] text-primary shrink-0 mt-0.5" />
            <div className="text-[13px]">
              <p className="font-semibold">
                Current:{' '}
                <span className="tabular-nums">
                  {formatVisitDayAndRange(appointment.startAt, appointment.endAt, timezone).dayText} ·{' '}
                  {formatSlotTime(appointment.startAt, timezone)}
                </span>
              </p>
              <p className="opacity-90 mt-0.5">
                Your current slot stays safe until your new time is confirmed.
              </p>
            </div>
          </div>

          {doctor && (
            <div className="flex items-center gap-3">
              <DoctorAvatar
                id={doctor.id}
                name={doctor.name}
                photoUrl={doctor.photoUrl}
                size="md"
              />
              <div className="min-w-0">
                <h2 className="text-[17px] font-bold text-text truncate">{doctor.name}</h2>
                <p className="text-[13px] text-text-muted truncate">
                  {doctor.speciality} · ~{doctor.defaultDurationMinutes} min
                </p>
              </div>
            </div>
          )}

          {error && <AlertBanner tone="warn" message={error} />}

          {/* Date chips */}
          <div className="-mx-4 px-4 md:mx-0 md:px-0 flex md:flex-wrap gap-2 overflow-x-auto md:overflow-visible no-scrollbar pb-1">
            {dates.map(d => {
              const count = slotsByDate[d]?.length ?? 0;
              const active = selectedDate === d;
              const { dayLabel, dateLabel } = formatDateChip(d, timezone);
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setSelectedDate(d);
                    setSelectedSlot(null);
                    setIdempotencyKey(crypto.randomUUID());
                  }}
                  className={`shrink-0 min-h-[64px] min-w-[84px] px-3 py-2 rounded-xl flex flex-col items-center justify-center border transition-all cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface text-text border-border-subtle'
                  }`}
                >
                  <span className="text-[12px] opacity-85">{dayLabel}</span>
                  <span className="text-[14px] font-bold tabular-nums">{dateLabel}</span>
                  <span className="text-[11px] opacity-85 tabular-nums">{count} open</span>
                </button>
              );
            })}
          </div>

          {/* Slots */}
          {daySlots.length === 0 ? (
            <div className="bg-surface rounded-2xl border border-border-subtle p-6 text-center flex flex-col items-center gap-3">
              <p className="text-[15px] text-text-muted">No open slots on this date.</p>
              <BtnSecondary onClick={() => navigate(`/appointments/${appointment.id}`)}>
                Keep current time
              </BtnSecondary>
            </div>
          ) : (
            <section className="bg-surface rounded-2xl border border-border-subtle p-5 shadow-sm flex flex-col gap-4">
              {(['morning', 'afternoon', 'evening'] as const).map(period => {
                const list = daySlots.filter(s => slotPeriod(s.startAt, timezone) === period);
                if (!list.length) return null;
                return (
                  <div key={period} className="flex flex-col gap-2">
                    <h3 className="text-[14px] font-semibold capitalize text-text-muted">{period}</h3>
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                      {list.map(s => {
                        const active = selectedSlot?.id === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setSelectedSlot(s);
                              setIdempotencyKey(crypto.randomUUID());
                            }}
                            className={`min-h-[44px] h-11 rounded-xl text-[14px] font-semibold tabular-nums flex items-center justify-center gap-1 transition-all cursor-pointer ${
                              active
                                ? 'bg-primary text-on-primary shadow-sm'
                                : 'bg-surface-alt/80 text-text border border-border-subtle hover:bg-accent-bg'
                            }`}
                          >
                            {active && <Icon name="check" className="text-[16px]" />}
                            <span>{formatSlotTime(s.startAt, timezone)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {/* Inline desktop CTA */}
          <div className="hidden md:flex justify-end pt-2">
            <BtnPrimary
              loading={submitting}
              loadingText="Moving your booking..."
              disabled={!selectedSlot || !navigator.onLine}
              onClick={() => void handleConfirm()}
            >
              <span>
                {selectedSlot
                  ? `Confirm new time · ${formatSlotTime(selectedSlot.startAt, timezone)}`
                  : 'Select a new time'}
              </span>
            </BtnPrimary>
          </div>
        </div>
      )}

      {appointment && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-bg/95 backdrop-blur-md border-t border-border-subtle px-4 py-3 pb-safe">
          <div className="max-w-[560px] mx-auto flex flex-col gap-2">
            <BtnPrimary
              loading={submitting}
              loadingText="Moving your booking..."
              disabled={!selectedSlot || !navigator.onLine}
              onClick={() => void handleConfirm()}
            >
              <span>
                {selectedSlot
                  ? `Confirm new time · ${formatSlotTime(selectedSlot.startAt, timezone)}`
                  : 'Select a new time'}
              </span>
            </BtnPrimary>
          </div>
        </div>
      )}
    </PatientLayout>
  );
}
