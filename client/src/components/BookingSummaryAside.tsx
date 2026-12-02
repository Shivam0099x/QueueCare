import { MaternityCradleIllustration } from '../assets/illustrations';
import { ClinicHeaderBand, DoctorAvatar, Icon } from './ui';
import type { Clinic, Doctor, Slot, VisitCategory } from '../types/api';
import { formatVisitDayAndRange } from '../utils/time';

export function BookingSummaryAside({
  step,
  clinic,
  doctor,
  slot,
  visitCategory,
}: {
  step: 1 | 2 | 3 | 4;
  clinic?: Clinic;
  doctor?: Doctor;
  slot?: Slot;
  visitCategory?: VisitCategory;
}) {
  const timezone = clinic?.timezone ?? 'Asia/Kolkata';
  const slotFmt = slot ? formatVisitDayAndRange(slot.startAt, slot.endAt, timezone) : null;

  return (
    <aside className="hidden lg:flex lg:col-span-4 flex-col gap-4 sticky top-24 self-start">
      {clinic ? (
        <ClinicHeaderBand name={clinic.name} subtitle={clinic.address} />
      ) : (
        <ClinicHeaderBand
          name="Your Visit Summary"
          subtitle="Details fill in as you choose your clinic, doctor, and time."
        />
      )}

      <div className="bg-surface rounded-2xl border border-border-subtle p-5 flex flex-col gap-4 shadow-sm">
        <div className="flex items-center justify-between text-[12px] font-semibold uppercase tracking-wider text-text-muted">
          <span>Booking progress</span>
          <span className="tabular-nums text-primary">Step {step} of 4</span>
        </div>

        <div className="flex flex-col divide-y divide-border-subtle text-[14px]">
          <div className="py-3 flex items-start gap-3">
            <Icon name="local_hospital" className="text-[19px] text-primary shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[12px] text-text-muted block">Clinic</span>
              <span className="font-semibold text-text">
                {clinic ? clinic.name : 'Not selected yet'}
              </span>
            </div>
          </div>

          <div className="py-3 flex items-start gap-3">
            {doctor ? (
              <DoctorAvatar id={doctor.id} name={doctor.name} photoUrl={doctor.photoUrl} size="sm" />
            ) : (
              <Icon name="stethoscope" className="text-[19px] text-primary shrink-0 mt-0.5" />
            )}
            <div className="min-w-0">
              <span className="text-[12px] text-text-muted block">Doctor</span>
              <span className="font-semibold text-text">
                {doctor ? `${doctor.name} · ${doctor.speciality}` : 'Choose a specialist'}
              </span>
            </div>
          </div>

          <div className="py-3 flex items-start gap-3">
            <Icon name="event_available" className="text-[19px] text-primary shrink-0 mt-0.5" />
            <div className="min-w-0">
              <span className="text-[12px] text-text-muted block">Date &amp; time</span>
              <span className="font-semibold text-text tabular-nums">
                {slotFmt ? `${slotFmt.dayText} · ${slotFmt.timeRange}` : 'Pick an open slot'}
              </span>
            </div>
          </div>
        </div>

        {visitCategory === 'pregnancy' && (
          <div className="pt-2 border-t border-border-subtle flex flex-col items-center text-center gap-2">
            <MaternityCradleIllustration className="w-[140px] h-auto" />
            <p className="text-[12px] text-accent-text font-medium">
              Maternity comfort theme active for your prenatal visit.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
