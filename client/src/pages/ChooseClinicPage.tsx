import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { discoveryApi } from '../api/endpoints';
import { BookingSummaryAside } from '../components/BookingSummaryAside';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnSecondary, Icon, SkeletonBlock } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import type { Clinic } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';
import { formatMinutesOfDay, todayOpeningLabel } from '../utils/time';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ChooseClinicPage() {
  const navigate = useNavigate();
  const { registerClinic } = useCatalog();

  const [clinics, setClinics] = useState<Clinic[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await discoveryApi.listClinics({ limit: 20 });
      setClinics(res.items);
      setNextCursor(res.nextCursor);
      res.items.forEach(registerClinic);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [registerClinic]);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const loadMore = async () => {
    if (!nextCursor) return;
    setLoadingMore(true);
    try {
      const res = await discoveryApi.listClinics({ limit: 20, cursor: nextCursor });
      setClinics(prev => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
      res.items.forEach(registerClinic);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const selectClinic = (clinic: Clinic) => {
    registerClinic(clinic);
    navigate(`/book/clinics/${clinic.id}/doctors`, { state: { clinic } });
  };

  return (
    <PatientLayout title="Choose clinic" showBack hideTabs stepProgress={25}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <BookingSummaryAside step={1} />

        <div className="lg:col-span-8 flex flex-col gap-5 max-w-[720px] w-full mx-auto lg:mx-0">
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-primary">
              Step 1 of 4 · Booking consultation
            </span>
            <h2 className="text-[24px] lg:text-[28px] font-bold text-text leading-tight">
              Where would you like to visit?
            </h2>
            <p className="text-[15px] text-text-muted">
              Pick a clinic to see available doctors and today&apos;s timings.
            </p>
          </div>

          {error && (
            <AlertBanner
              tone="danger"
              message={error}
              actionLabel="Retry"
              onAction={() => void loadInitial()}
            />
          )}

          {loading ? (
            <div className="flex flex-col gap-3">
              <SkeletonBlock className="h-24 rounded-xl" />
              <SkeletonBlock className="h-24 rounded-xl" />
              <SkeletonBlock className="h-24 rounded-xl" />
            </div>
          ) : clinics.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-4">
              <p className="text-[16px] text-text-muted">
                No clinics are open for online booking right now.
              </p>
              <BtnSecondary onClick={() => void loadInitial()}>Refresh</BtnSecondary>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border-subtle">
              {clinics.map(clinic => {
                const isExpanded = expandedId === clinic.id;
                return (
                  <div key={clinic.id} className="py-4 first:pt-1">
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => selectClinic(clinic)}
                        className="flex-1 text-left min-w-0 group cursor-pointer focus:outline-none"
                      >
                        <h3 className="text-[17px] font-semibold text-text group-hover:text-primary transition-colors">
                          {clinic.name}
                        </h3>
                        <div className="mt-1 flex items-center gap-1.5 text-[14px] text-text-muted">
                          <Icon name="location_on" className="text-[16px] shrink-0" />
                          <span className="truncate">{clinic.address}</span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 py-1 px-2.5 rounded-lg bg-accent-bg text-accent-text text-[13px] font-semibold tabular-nums">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                            {todayOpeningLabel(clinic.openingHours, clinic.timezone)}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        aria-label={`Select ${clinic.name}`}
                        onClick={() => selectClinic(clinic)}
                        className="w-11 h-11 rounded-full bg-surface-alt hover:bg-accent-bg text-text-muted hover:text-primary flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        <Icon name="chevron_right" className="text-[22px]" />
                      </button>
                    </div>

                    <div className="mt-2">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : clinic.id)}
                        className="text-[13px] font-semibold text-primary hover:underline inline-flex items-center gap-1 min-h-[36px] cursor-pointer"
                      >
                        <span>
                          {isExpanded ? 'Hide weekly hours & contact' : 'View weekly hours & phone'}
                        </span>
                        <Icon
                          name={isExpanded ? 'expand_less' : 'expand_more'}
                          className="text-[16px]"
                        />
                      </button>

                      {isExpanded && (
                        <div className="mt-2 p-3 rounded-xl bg-surface-alt text-[13px] text-text-muted space-y-1.5">
                          {clinic.contactPhone && (
                            <div className="flex items-center justify-between">
                              <span>Phone</span>
                              <a
                                href={`tel:${clinic.contactPhone}`}
                                className="font-semibold text-primary hover:underline tabular-nums"
                              >
                                {clinic.contactPhone}
                              </a>
                            </div>
                          )}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                            {clinic.openingHours.map(h => (
                              <div key={h.dayOfWeek} className="flex items-center justify-between tabular-nums">
                                <span className="font-medium text-text">{DAY_NAMES[h.dayOfWeek]}</span>
                                <span>
                                  {formatMinutesOfDay(h.startMinute)} – {formatMinutesOfDay(h.endMinute)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {nextCursor && (
            <div>
              <BtnSecondary onClick={() => void loadMore()} disabled={loadingMore}>
                {loadingMore ? 'Loading more...' : 'Show more clinics'}
              </BtnSecondary>
            </div>
          )}
        </div>
      </div>
    </PatientLayout>
  );
}
