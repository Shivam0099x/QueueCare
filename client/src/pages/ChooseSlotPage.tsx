import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { DateTime } from 'luxon';
import { discoveryApi } from '../api/endpoints';
import { BookingSummaryAside } from '../components/BookingSummaryAside';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnPrimary, BtnSecondary, Icon, SkeletonBlock } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import type { Clinic, Doctor, Slot } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';
import {
  clinicLocalDateRange,
  formatDateChip,
  formatSlotTime,
  slotPeriod,
} from '../utils/time';

export function ChooseSlotPage() {
  const { clinicId = '', doctorId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { clinicsById, doctorsById, ensureClinics, ensureDoctors } = useCatalog();

  const navState = location.state as { clinic?: Clinic; doctor?: Doctor; slotTakenMessage?: string } | null;
  const clinic = navState?.clinic ?? clinicsById[clinicId];
  const doctor = navState?.doctor ?? doctorsById[doctorId];
  const timezone = clinic?.timezone ?? 'Asia/Kolkata';

  const { from, to, dates } = useMemo(() => clinicLocalDateRange(14, timezone), [timezone]);
  const [selectedDate, setSelectedDate] = useState<string>(from);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSlots = useCallback(async () => {
    if (!doctorId) return;
    setLoading(true);
    setError(null);
    try {
      const [slotsRes] = await Promise.all([
        discoveryApi.listSlots(doctorId, from, to),
        clinic ? Promise.resolve([]) : ensureClinics(),
        doctor || !clinicId ? Promise.resolve([]) : ensureDoctors(clinicId),
      ]);
      setSlots(slotsRes.items);
      setSelectedSlot(null);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [clinic, clinicId, doctor, doctorId, ensureClinics, ensureDoctors, from, to]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const slotsByDate = useMemo(() => {
    const map: Record<string, Slot[]> = {};
    for (const d of dates) map[d] = [];
    for (const slot of slots) {
      const localDate = DateTime.fromISO(slot.startAt, { zone: 'utc' }).setZone(timezone).toISODate()!;
      if (!map[localDate]) map[localDate] = [];
      map[localDate].push(slot);
    }
    return map;
  }, [dates, slots, timezone]);

  const daySlots = slotsByDate[selectedDate] ?? [];
  const grouped = useMemo(() => {
    const morning: Slot[] = [];
    const afternoon: Slot[] = [];
    const evening: Slot[] = [];
    for (const s of daySlots) {
      const p = slotPeriod(s.startAt, timezone);
      if (p === 'morning') morning.push(s);
      else if (p === 'afternoon') afternoon.push(s);
      else evening.push(s);
    }
    return { morning, afternoon, evening };
  }, [daySlots, timezone]);

  const earliestDateWithSlots = useMemo(
    () => dates.find(d => (slotsByDate[d]?.length ?? 0) > 0) ?? null,
    [dates, slotsByDate]
  );

  useEffect(() => {
    if (!loading && (slotsByDate[selectedDate]?.length ?? 0) === 0 && earliestDateWithSlots) {
      setSelectedDate(earliestDateWithSlots);
    }
  }, [earliestDateWithSlots, loading, selectedDate, slotsByDate]);

  const handleContinue = () => {
    if (!selectedSlot) return;
    navigate('/book/confirm', {
      state: { clinic, doctor, slot: selectedSlot, clinicId, doctorId },
    });
  };

  const renderGroup = (label: string, icon: string, list: Slot[]) => {
    if (list.length === 0) return null;
    return (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-accent-bg text-accent-text flex items-center justify-center">
              <Icon name={icon} className="text-[15px]" />
            </span>
            <h3 className="text-[15px] font-semibold text-text">{label}</h3>
          </div>
          <span className="text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-alt text-text-muted tabular-nums">
            {list.length} {list.length === 1 ? 'slot' : 'slots'}
          </span>
        </div>
        <div
          className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5"
          role="radiogroup"
          aria-label={`${label} slots`}
        >
          {list.map(slot => {
            const active = selectedSlot?.id === slot.id;
            const timeLabel = formatSlotTime(slot.startAt, timezone);
            return (
              <button
                key={slot.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedSlot(slot)}
                className={`min-h-[44px] h-11 px-2 rounded-xl text-[14px] font-semibold tabular-nums flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  active
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-alt/80 hover:bg-accent-bg text-text border border-border-subtle'
                }`}
              >
                {active && <Icon name="check" className="text-[16px]" />}
                <span>{timeLabel}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <PatientLayout
      title="Choose time"
      showBack
      hideTabs
      stepProgress={75}
      rightSlot={
        <button
          type="button"
          onClick={() => navigate(`/book/clinics/${clinicId}/doctors`)}
          className="text-[13px] font-semibold text-primary hover:underline px-2 min-h-[44px] cursor-pointer"
        >
          Switch doctor
        </button>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <BookingSummaryAside step={3} clinic={clinic} doctor={doctor} slot={selectedSlot ?? undefined} />

        <div className="lg:col-span-8 flex flex-col gap-5 max-w-[720px] w-full mx-auto lg:mx-0">
          <div className="flex flex-col gap-1">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-primary">
              Step 3 of 4 · Booking consultation
            </span>
            <h2 className="text-[24px] lg:text-[28px] font-bold text-text leading-tight">
              Pick a time that works for you
            </h2>
            {doctor && (
              <p className="text-[14px] text-text-muted">
                {doctor.name}
                {clinic ? ` at ${clinic.name}` : ''} · ~{doctor.defaultDurationMinutes} min
              </p>
            )}
          </div>

          {navState?.slotTakenMessage && (
            <AlertBanner tone="warn" message={navState.slotTakenMessage} />
          )}

          {error && (
            <AlertBanner
              tone="danger"
              message={error}
              actionLabel="Retry"
              onAction={() => void loadSlots()}
            />
          )}

          {/* Horizontal scroll on mobile, wrapped compact strip on desktop */}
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
                  }}
                  className={`shrink-0 min-h-[60px] min-w-[82px] px-3 py-2 rounded-xl flex flex-col items-center justify-center border transition-all cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface text-text border-border-subtle hover:border-border-strong'
                  }`}
                >
                  <span className={`text-[12px] font-medium ${active ? 'text-on-primary/90' : 'text-text-muted'}`}>
                    {dayLabel}
                  </span>
                  <span className="text-[14px] font-bold tabular-nums mt-0.5">{dateLabel}</span>
                  <span
                    className={`text-[11px] mt-0.5 tabular-nums ${
                      active ? 'text-on-primary/90' : count > 0 ? 'text-primary font-semibold' : 'text-text-muted'
                    }`}
                  >
                    {count > 0 ? `${count} open` : 'None'}
                  </span>
                </button>
              );
            })}
          </div>

          {loading ? (
            <SkeletonBlock className="h-56 rounded-2xl" />
          ) : daySlots.length === 0 ? (
            <div className="bg-surface rounded-2xl border border-border-subtle p-6 text-center flex flex-col items-center gap-3">
              <Icon name="event_busy" className="text-[32px] text-text-muted" />
              <h3 className="text-[17px] font-bold text-text">No open slots on this day</h3>
              <p className="text-[14px] text-text-muted">
                {earliestDateWithSlots
                  ? 'Jump to the next day with openings, or pick another doctor.'
                  : 'No slots are open in the next 14 days for this doctor.'}
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-2">
                {earliestDateWithSlots && (
                  <BtnPrimary onClick={() => setSelectedDate(earliestDateWithSlots)}>
                    Jump to next available day
                  </BtnPrimary>
                )}
                <BtnSecondary onClick={() => navigate(`/book/clinics/${clinicId}/doctors`)}>
                  Try another doctor
                </BtnSecondary>
              </div>
            </div>
          ) : (
            <section className="bg-surface rounded-2xl border border-border-subtle p-5 shadow-sm flex flex-col gap-5">
              {renderGroup('Morning', 'wb_sunny', grouped.morning)}
              {grouped.morning.length > 0 && (grouped.afternoon.length > 0 || grouped.evening.length > 0) && (
                <div className="h-px bg-border-subtle" />
              )}
              {renderGroup('Afternoon', 'wb_twilight', grouped.afternoon)}
              {grouped.afternoon.length > 0 && grouped.evening.length > 0 && (
                <div className="h-px bg-border-subtle" />
              )}
              {renderGroup('Evening', 'nights_stay', grouped.evening)}

              {/* Desktop Inline CTA */}
              <div className="hidden md:flex items-center justify-between pt-3 border-t border-border-subtle gap-4">
                <p className="text-[12px] text-text-muted">
                  Times shown in {clinic?.name ?? 'clinic'} local time ({timezone}).
                </p>
                <BtnPrimary disabled={!selectedSlot} onClick={handleContinue}>
                  <span>
                    {selectedSlot
                      ? `Continue · ${formatSlotTime(selectedSlot.startAt, timezone)}`
                      : 'Select a time slot'}
                  </span>
                  <Icon name="arrow_forward" className="text-[20px]" />
                </BtnPrimary>
              </div>
            </section>
          )}

          <p className="md:hidden text-[12px] text-text-muted text-center">
            Times are shown in {clinic?.name ?? 'clinic'} local time ({timezone}).
          </p>
        </div>
      </div>

      {/* Mobile Sticky Bottom CTA (< 768px only) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-bg/95 backdrop-blur-md border-t border-border-subtle px-4 py-3 pb-safe">
        <div className="max-w-[560px] mx-auto">
          <BtnPrimary disabled={!selectedSlot} onClick={handleContinue}>
            <span>
              {selectedSlot
                ? `Continue · ${formatSlotTime(selectedSlot.startAt, timezone)}`
                : 'Select a time slot'}
            </span>
            <Icon name="arrow_forward" className="text-[20px]" />
          </BtnPrimary>
        </div>
      </div>
    </PatientLayout>
  );
}
