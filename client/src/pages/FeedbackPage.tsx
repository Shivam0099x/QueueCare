import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { appointmentsApi, experienceApi } from '../api/endpoints';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnPrimary, Icon, SkeletonBlock } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import type { Appointment, TipItem } from '../types/api';
import { ApiClientError, friendlyErrorMessage } from '../utils/errors';

const RATINGS = [
  { value: 1, label: 'Rough' },
  { value: 2, label: 'Okay' },
  { value: 3, label: 'Good' },
  { value: 4, label: 'Great' },
  { value: 5, label: 'Cared for' },
] as const;

function RatingFace({ value, selected }: { value: number; selected: boolean }) {
  const stroke = selected ? 'currentColor' : 'currentColor';
  return (
    <svg className="w-6 h-6" fill="none" stroke={stroke} strokeLinecap="round" strokeLinejoin="round" strokeWidth={selected ? 2 : 1.8} viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" />
      <path d="M9 10h.01M15 10h.01" />
      {value === 1 && <path d="M15 15.5c-.8-.5-1.9-.8-3-.8s-2.2.3-3 .8" />}
      {value === 2 && <path d="M9.5 15h5" />}
      {value === 3 && <path d="M9.5 14.5c.7.6 1.6.9 2.5.9s1.8-.3 2.5-.9" />}
      {value === 4 && <path d="M8.5 14c1 1.6 2.3 2.2 3.5 2.2s2.5-.6 3.5-2.2" />}
      {value === 5 && (
        <>
          <path d="M8 13.5c1.2 2.2 2.6 2.8 4 2.8s2.8-.6 4-2.8" />
          <path d="M8 13.5h8" />
        </>
      )}
    </svg>
  );
}

export function FeedbackPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { clinicsById, doctorsById, ensureClinics, ensureDoctors } = useCatalog();

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [afterTip, setAfterTip] = useState<TipItem | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const [apptRes, tipsRes] = await Promise.all([
        appointmentsApi.get(id),
        experienceApi.tips('after_visit', id).catch(() => ({ items: [] })),
        ensureClinics(),
      ]);
      setAppointment(apptRes.appointment);
      setAfterTip(tipsRes.items[0] ?? null);
      await ensureDoctors(apptRes.appointment.clinicId).catch(() => []);
    } catch (err) {
      setError(friendlyErrorMessage(err, 'feedback'));
    } finally {
      setLoading(false);
    }
  }, [ensureClinics, ensureDoctors, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async () => {
    if (!id || rating === null) return;
    setSubmitting(true);
    setError(null);
    try {
      await appointmentsApi.submitFeedback(id, rating);
      setSubmitted(true);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'ILLEGAL_TRANSITION') {
        setSubmitted(true);
      } else {
        setError(friendlyErrorMessage(err, 'feedback'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const firstName = user?.name.split(/\s+/)[0] ?? 'there';
  const clinic = appointment ? clinicsById[appointment.clinicId] : undefined;
  const doctor = appointment ? doctorsById[appointment.doctorId] : undefined;

  return (
    <PatientLayout
      title="Visit Complete"
      showBack
      hideTabs
      rightSlot={
        <Link
          to="/home"
          className="text-[14px] font-semibold text-primary hover:underline px-2 min-h-[44px] inline-flex items-center"
        >
          Done
        </Link>
      }
    >
      {loading ? (
        <SkeletonBlock className="h-64 rounded-2xl" />
      ) : (
        <div className="flex flex-col gap-6 pt-2">
          {/* Warm Leaf-Heart Emblem */}
          <div className="flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-full bg-accent-bg flex items-center justify-center mb-3">
              <svg className="w-9 h-9" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  d="M14 34C14 22 25 13 36 12C36 23 29 34 17 34C15.8 34 14.8 34 14 34Z"
                  fill="var(--qc-primary)"
                  fillOpacity="0.85"
                />
                <path d="M15 33C21 27 28 21 35 13" stroke="var(--qc-bg)" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </div>
            <h2 className="text-[24px] font-bold text-text leading-tight">
              Thank you for visiting today, {firstName}
            </h2>
            {doctor && (
              <p className="text-[14px] text-text-muted mt-1">
                {doctor.name}
                {clinic ? ` · ${clinic.name}` : ''}
              </p>
            )}
          </div>

          {error && <AlertBanner tone="danger" message={error} />}

          {/* Single Hero Surface: 1-5 Emoji Rating */}
          <section className="bg-surface rounded-2xl border border-border-subtle p-5 shadow-sm flex flex-col gap-5">
            {submitted ? (
              <div className="text-center py-3 flex flex-col items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-success-bg text-success-text flex items-center justify-center">
                  <Icon name="check" className="text-[26px]" />
                </div>
                <h3 className="text-[18px] font-bold text-text">
                  Thank you! Your feedback was saved.
                </h3>
                <p className="text-[14px] text-text-muted">
                  Wishing you a smooth recovery.
                </p>
                <BtnPrimary onClick={() => navigate('/home')}>Back to Home</BtnPrimary>
              </div>
            ) : (
              <>
                <h3 className="text-[17px] font-semibold text-text text-center">
                  How did your visit feel today?
                </h3>
                <div
                  role="radiogroup"
                  aria-label="Visit experience rating"
                  className="grid grid-cols-5 gap-1.5"
                >
                  {RATINGS.map(item => {
                    const selected = rating === item.value;
                    return (
                      <button
                        key={item.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`${item.value} - ${item.label}`}
                        onClick={() => setRating(item.value)}
                        className={`min-h-[76px] rounded-xl p-1.5 flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                          selected
                            ? 'bg-accent-bg border-2 border-primary text-accent-text shadow-sm'
                            : 'bg-bg hover:bg-surface-alt border border-transparent text-text-muted'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center ${
                            selected ? 'bg-primary text-on-primary' : 'bg-surface-alt text-text-muted'
                          }`}
                        >
                          <RatingFace value={item.value} selected={selected} />
                        </div>
                        <span className="text-[12px] font-bold tabular-nums">{item.value}</span>
                        <span className="text-[10px] font-medium leading-none">{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <BtnPrimary
                  loading={submitting}
                  loadingText="Sending..."
                  disabled={rating === null || !navigator.onLine}
                  onClick={() => void handleSubmit()}
                >
                  <span>Send rating</span>
                  <Icon name="arrow_forward" className="text-[18px]" />
                </BtnPrimary>
              </>
            )}
          </section>

          {afterTip && (
            <>
              <div className="h-px bg-border-subtle" />
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-accent-bg text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <Icon name="spa" className="text-[20px]" />
                </div>
                <div>
                  <p className="text-[14px] font-semibold text-text">After your visit</p>
                  <p className="text-[14px] text-text-muted mt-0.5 leading-relaxed">{afterTip.text}</p>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </PatientLayout>
  );
}
