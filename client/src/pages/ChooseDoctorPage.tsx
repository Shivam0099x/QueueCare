import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { discoveryApi } from '../api/endpoints';
import { BookingSummaryAside } from '../components/BookingSummaryAside';
import { PatientLayout } from '../components/PatientLayout';
import { AlertBanner, BtnSecondary, ClinicHeaderBand, DoctorAvatar, Icon, SkeletonBlock } from '../components/ui';
import { useCatalog } from '../context/CatalogContext';
import type { Clinic, Doctor } from '../types/api';
import { friendlyErrorMessage } from '../utils/errors';

export function ChooseDoctorPage() {
  const { clinicId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { clinicsById, ensureClinics, registerDoctor } = useCatalog();

  const stateClinic = (location.state as { clinic?: Clinic } | null)?.clinic;
  const clinic = stateClinic ?? clinicsById[clinicId];

  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedBioId, setExpandedBioId] = useState<string | null>(null);

  const loadDoctors = useCallback(async () => {
    if (!clinicId) return;
    setLoading(true);
    setError(null);
    try {
      const [docsRes] = await Promise.all([
        discoveryApi.listDoctors(clinicId, { limit: 20 }),
        clinic ? Promise.resolve([]) : ensureClinics(),
      ]);
      setDoctors(docsRes.items);
      setNextCursor(docsRes.nextCursor);
      docsRes.items.forEach(d => registerDoctor(clinicId, d));
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [clinic, clinicId, ensureClinics, registerDoctor]);

  useEffect(() => {
    void loadDoctors();
  }, [loadDoctors]);

  const loadMore = async () => {
    if (!nextCursor || !clinicId) return;
    setLoadingMore(true);
    try {
      const res = await discoveryApi.listDoctors(clinicId, { limit: 20, cursor: nextCursor });
      setDoctors(prev => [...prev, ...res.items]);
      setNextCursor(res.nextCursor);
      res.items.forEach(d => registerDoctor(clinicId, d));
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  };

  const selectDoctor = (doctor: Doctor) => {
    registerDoctor(clinicId, doctor);
    navigate(`/book/clinics/${clinicId}/doctors/${doctor.id}/slots`, {
      state: { clinic, doctor },
    });
  };

  return (
    <PatientLayout title={clinic?.name ?? 'Choose doctor'} showBack hideTabs stepProgress={50}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <BookingSummaryAside step={2} clinic={clinic} />

        <div className="lg:col-span-8 flex flex-col gap-5 max-w-[720px] w-full mx-auto lg:mx-0">
          {clinic && (
            <div className="lg:hidden">
              <ClinicHeaderBand name={clinic.name} subtitle={clinic.address} />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-semibold uppercase tracking-wider text-primary">
              Step 2 of 4 · In-clinic consultation
            </span>
            <h2 className="text-[24px] lg:text-[28px] font-bold text-text leading-tight">
              Who would you like to see?
            </h2>
          </div>

          {error && (
            <AlertBanner
              tone="danger"
              message={error}
              actionLabel="Retry"
              onAction={() => void loadDoctors()}
            />
          )}

          {loading ? (
            <div className="flex flex-col gap-3">
              <SkeletonBlock className="h-24 rounded-xl" />
              <SkeletonBlock className="h-24 rounded-xl" />
              <SkeletonBlock className="h-24 rounded-xl" />
            </div>
          ) : doctors.length === 0 ? (
            <div className="py-10 text-center flex flex-col items-center gap-4">
              <p className="text-[16px] text-text-muted">
                No doctors are currently listed for this clinic.
              </p>
              <BtnSecondary onClick={() => navigate('/book/clinics')}>
                Choose another clinic
              </BtnSecondary>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-border-subtle">
              {doctors.map(doctor => {
                const expanded = expandedBioId === doctor.id;
                const longBio = Boolean(doctor.bio && doctor.bio.length > 90);
                return (
                  <div key={doctor.id} className="py-4 first:pt-1">
                    <button
                      type="button"
                      onClick={() => selectDoctor(doctor)}
                      className="w-full text-left flex items-start gap-3.5 group cursor-pointer focus:outline-none min-h-[56px]"
                    >
                      <DoctorAvatar id={doctor.id} name={doctor.name} photoUrl={doctor.photoUrl} size="md" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-[16px] font-semibold text-text group-hover:text-primary transition-colors truncate">
                            {doctor.name}
                          </h3>
                          <span className="text-[12px] font-semibold px-2.5 py-0.5 rounded-full bg-surface-alt text-text-muted tabular-nums shrink-0">
                            ~{doctor.defaultDurationMinutes} min
                          </span>
                        </div>
                        <p className="text-[14px] text-text-muted mt-0.5">{doctor.speciality}</p>
                        {doctor.bio && (
                          <p
                            className={`text-[13px] text-text-muted mt-1.5 leading-snug ${
                              expanded ? '' : 'line-clamp-2'
                            }`}
                          >
                            {doctor.bio}
                          </p>
                        )}
                      </div>
                      <Icon
                        name="chevron_right"
                        className="text-[22px] text-text-muted group-hover:text-primary self-center shrink-0"
                      />
                    </button>

                    {longBio && (
                      <button
                        type="button"
                        onClick={() => setExpandedBioId(expanded ? null : doctor.id)}
                        className="ml-15 mt-1 text-[13px] font-semibold text-primary hover:underline cursor-pointer"
                      >
                        {expanded ? 'Show less' : 'Read bio'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {nextCursor && (
            <div>
              <BtnSecondary onClick={() => void loadMore()} disabled={loadingMore}>
                {loadingMore ? 'Loading more...' : 'Show more doctors'}
              </BtnSecondary>
            </div>
          )}
        </div>
      </div>
    </PatientLayout>
  );
}
