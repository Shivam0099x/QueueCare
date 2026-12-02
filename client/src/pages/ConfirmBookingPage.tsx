import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { appointmentsApi } from '../api/endpoints';
import { MaternityCradleIllustration } from '../assets/illustrations';
import { BookingSummaryAside } from '../components/BookingSummaryAside';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnPrimary, DoctorAvatar, Icon } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import type { Clinic, Doctor, Slot, VisitCategory } from '../types/api';
import { ApiClientError, friendlyErrorMessage } from '../utils/errors';
import { formatVisitDayAndRange } from '../utils/time';

const VISIT_CATEGORIES: Array<{ key: VisitCategory; label: string }> = [
  { key: 'general', label: 'General' },
  { key: 'pregnancy', label: 'Pregnancy' },
  { key: 'child', label: 'Child' },
  { key: 'follow_up', label: 'Follow-up' },
  { key: 'other', label: 'Other' },
];

export function ConfirmBookingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, setResolvedTheme } = useAuth();

  const state = location.state as {
    clinic?: Clinic;
    doctor?: Doctor;
    slot?: Slot;
    clinicId?: string;
    doctorId?: string;
  } | null;

  const clinic = state?.clinic;
  const doctor = state?.doctor;
  const slot = state?.slot;

  const [visitCategory, setVisitCategory] = useState<VisitCategory>('general');
  const [noteOpen, setNoteOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [submitting, setSubmitting] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.themePreference || user.themePreference === 'auto') {
      setResolvedTheme(visitCategory === 'pregnancy' ? 'maternity' : 'soft');
    }
  }, [setResolvedTheme, user?.themePreference, visitCategory]);

  if (!slot) {
    return (
      <PatientLayout title="Confirm booking" showBack hideTabs stepProgress={100}>
        <div className="py-10 text-center flex flex-col items-center gap-4">
          <p className="text-[16px] text-text-muted">Please choose a time slot first.</p>
          <BtnPrimary onClick={() => navigate('/book/clinics')}>Browse clinics</BtnPrimary>
        </div>
      </PatientLayout>
    );
  }

  const timezone = clinic?.timezone ?? 'Asia/Kolkata';
  const { dayText, timeRange } = formatVisitDayAndRange(slot.startAt, slot.endAt, timezone);

  const handleCategoryChange = (next: VisitCategory) => {
    setVisitCategory(next);
    setIdempotencyKey(crypto.randomUUID());
    setErrorCode(null);
    setErrorMessage(null);
  };

  const handleReasonChange = (val: string) => {
    setReason(val.slice(0, 250));
    setIdempotencyKey(crypto.randomUUID());
  };

  const handleConfirm = async () => {
    setSubmitting(true);
    setErrorCode(null);
    setErrorMessage(null);
    try {
      const trimmedReason = reason.trim();
      const res = await appointmentsApi.book(
        {
          slotId: slot.id,
          visitCategory,
          ...(trimmedReason ? { reason: trimmedReason } : {}),
        },
        idempotencyKey
      );
      navigate(`/appointments/${res.appointment.id}`, {
        replace: true,
        state: { justBooked: true },
      });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorCode(err.code);
        if (err.code === 'IDEMPOTENCY_CONFLICT') {
          setIdempotencyKey(crypto.randomUUID());
        }
      }
      setErrorMessage(friendlyErrorMessage(err, 'booking'));
    } finally {
      setSubmitting(false);
    }
  };

  const returnToSlots = () => {
    const cid = clinic?.id ?? state?.clinicId ?? '';
    const did = doctor?.id ?? state?.doctorId ?? '';
    navigate(`/book/clinics/${cid}/doctors/${did}/slots`, {
      replace: true,
      state: {
        clinic,
        doctor,
        slotTakenMessage: errorMessage ?? undefined,
      },
    });
  };

  return (
    <PatientLayout title="Confirm booking" showBack hideTabs stepProgress={100}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <BookingSummaryAside
          step={4}
          clinic={clinic}
          doctor={doctor}
          slot={slot}
          visitCategory={visitCategory}
        />

        <div className="lg:col-span-8 flex flex-col gap-5 max-w-[720px] w-full mx-auto lg:mx-0">
          <div className="flex flex-col gap-1">
            <span className="inline-flex self-start items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-accent-text bg-accent-bg px-2.5 py-1 rounded-full mb-1">
              {visitCategory === 'pregnancy'
                ? 'Step 4 of 4 · Prenatal Consultation'
                : 'Step 4 of 4 · Almost done'}
            </span>
            <h2 className="text-[24px] lg:text-[28px] font-bold text-text leading-tight">
              {visitCategory === 'pregnancy' ? 'Confirm your visit' : 'Confirm your appointment'}
            </h2>
            <p className="text-[14px] text-text-muted">
              Please check your visit details before confirming.
            </p>
          </div>

          {errorMessage && (
            <AlertBanner
              tone={errorCode === 'SLOT_TAKEN' ? 'warn' : 'danger'}
              message={errorMessage}
              actionLabel={
                errorCode === 'SLOT_TAKEN'
                  ? 'Pick another slot'
                  : errorCode === 'DUPLICATE_BOOKING'
                    ? 'View existing visit'
                    : undefined
              }
              onAction={
                errorCode === 'SLOT_TAKEN'
                  ? returnToSlots
                  : errorCode === 'DUPLICATE_BOOKING'
                    ? () => navigate('/home')
                    : undefined
              }
            />
          )}

          {/* Hero Summary Surface (shown on mobile/tablet, compact on desktop where left pane also shows it) */}
          <section className="bg-surface rounded-2xl border border-border-subtle p-5 shadow-sm flex flex-col gap-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <DoctorAvatar id={doctor?.id} name={doctor?.name ?? 'Doctor'} photoUrl={doctor?.photoUrl} size="md" />
                <div className="min-w-0">
                  <h3 className="text-[17px] font-bold text-text truncate">
                    {doctor?.name ?? 'Clinic Doctor'}
                  </h3>
                  <p className="text-[14px] text-text-muted truncate">
                    {doctor?.speciality ?? 'Consultation'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={returnToSlots}
                className="px-3 py-1.5 rounded-lg bg-surface-alt hover:bg-accent-bg text-primary text-[13px] font-semibold shrink-0 cursor-pointer min-h-[36px]"
              >
                Change
              </button>
            </div>

            <div className="bg-surface-alt/70 rounded-xl p-3 flex flex-col gap-2 text-[14px] font-medium text-text">
              {clinic && (
                <div className="flex items-center gap-2">
                  <Icon name="local_hospital" filled className="text-[18px] text-primary shrink-0" />
                  <span className="truncate">{clinic.name}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Icon name="event_available" className="text-[18px] text-primary shrink-0" />
                <span className="tabular-nums">
                  {dayText} · {timeRange}
                </span>
              </div>
            </div>
          </section>

          {visitCategory === 'pregnancy' && (
            <div className="lg:hidden flex justify-center">
              <MaternityCradleIllustration className="w-[140px] h-auto" />
            </div>
          )}

          {/* Visit Category Chips */}
          <section className="flex flex-col gap-2.5">
            <h3 className="text-[16px] font-semibold text-text">What kind of visit is this?</h3>
            <div className="flex flex-wrap gap-2">
              {VISIT_CATEGORIES.map(cat => {
                const selected = visitCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => handleCategoryChange(cat.key)}
                    className={`min-h-[44px] px-4 rounded-xl text-[14px] font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                      selected
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'bg-surface border border-border-subtle text-text hover:border-border-strong'
                    }`}
                  >
                    {selected && <Icon name="check" className="text-[16px]" />}
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <div className="h-px bg-border-subtle" />

          {/* Collapsible Optional Note */}
          <section className="flex flex-col">
            <button
              type="button"
              aria-expanded={noteOpen}
              onClick={() => setNoteOpen(o => !o)}
              className="flex items-center justify-between py-2 text-left w-full cursor-pointer min-h-[44px]"
            >
              <div className="flex items-center gap-2">
                <Icon name="edit_note" className="text-[20px] text-primary" />
                <span className="text-[15px] font-semibold text-text">
                  + Add a short note for the doctor (optional)
                </span>
              </div>
              <Icon
                name={noteOpen ? 'keyboard_arrow_up' : 'keyboard_arrow_down'}
                className="text-[20px] text-text-muted"
              />
            </button>

            {noteOpen && (
              <div className="mt-2 flex flex-col gap-1.5">
                <textarea
                  rows={3}
                  maxLength={250}
                  value={reason}
                  onChange={e => handleReasonChange(e.target.value)}
                  placeholder="E.g., Mild fever for 2 days, follow-up on test report..."
                  className="w-full p-3 rounded-xl bg-surface border border-border-strong text-[15px] text-text placeholder:text-text-muted/70 focus:border-primary focus:outline-none"
                />
                <div className="flex items-center justify-between text-[12px] text-text-muted">
                  <span>Shared only with your care team at the clinic.</span>
                  <span className="tabular-nums">{reason.length}/250</span>
                </div>
              </div>
            )}
          </section>

          <div className="flex items-center gap-2 text-[13px] text-text-muted">
            <Icon name="verified_user" filled className="text-[17px] text-primary shrink-0" />
            <span>Free cancellation up to 30 minutes before your visit.</span>
          </div>

          {errorCode === 'DUPLICATE_BOOKING' && (
            <Link to="/home" className="text-[14px] font-semibold text-primary hover:underline">
              Return to Home to view existing visit
            </Link>
          )}

          {/* Desktop Inline Confirm Button */}
          <div className="hidden md:flex pt-2">
            {errorCode === 'SLOT_TAKEN' ? (
              <BtnPrimary onClick={returnToSlots}>
                <span>Pick another slot</span>
                <Icon name="arrow_forward" className="text-[20px]" />
              </BtnPrimary>
            ) : (
              <BtnPrimary
                loading={submitting}
                loadingText="Reserving your slot..."
                disabled={!navigator.onLine}
                onClick={() => void handleConfirm()}
              >
                <span>Confirm booking</span>
                <Icon name="arrow_forward" className="text-[20px]" />
              </BtnPrimary>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Sticky Bottom CTA */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-bg/95 backdrop-blur-md border-t border-border-subtle px-4 py-3 pb-safe">
        <div className="max-w-[560px] mx-auto">
          {errorCode === 'SLOT_TAKEN' ? (
            <BtnPrimary onClick={returnToSlots}>
              <span>Pick another slot</span>
              <Icon name="arrow_forward" className="text-[20px]" />
            </BtnPrimary>
          ) : (
            <BtnPrimary
              loading={submitting}
              loadingText="Reserving your slot..."
              disabled={!navigator.onLine}
              onClick={() => void handleConfirm()}
            >
              <span>Confirm booking</span>
              <Icon name="arrow_forward" className="text-[20px]" />
            </BtnPrimary>
          )}
        </div>
      </div>
    </PatientLayout>
  );
}
