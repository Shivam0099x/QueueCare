import { useState } from 'react';
import { appointmentsApi } from '../api/endpoints';
import type { Appointment, Clinic, Doctor } from '../types/api';
import { ApiClientError, friendlyErrorMessage } from '../utils/errors';
import { formatVisitDayAndRange, isWithinSelfCancelCutoff } from '../utils/time';
import { ActionSheet, AlertBanner, BtnDanger, BtnPrimary, Icon } from './ui';

export function CancelVisitSheet({
  open,
  onClose,
  appointment,
  clinic,
  doctor,
  onCancelled,
  onReschedule,
}: {
  open: boolean;
  onClose: () => void;
  appointment: Appointment;
  clinic?: Clinic;
  doctor?: Doctor;
  onCancelled: (cancelledAt: string | null) => void;
  onReschedule: () => void;
}) {
  const [showNote, setShowNote] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cutoffBlocked, setCutoffBlocked] = useState(() => isWithinSelfCancelCutoff(appointment.startAt));
  const [error, setError] = useState<string | null>(null);

  const { dayText, timeRange } = formatVisitDayAndRange(
    appointment.startAt,
    appointment.endAt,
    clinic?.timezone
  );

  const handleCancel = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await appointmentsApi.cancel(appointment.id, reason);
      onCancelled(res.appointment.cancelledAt);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'CUTOFF_PASSED') {
        setCutoffBlocked(true);
      } else {
        setError(friendlyErrorMessage(err, 'cancel'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ActionSheet
      open={open}
      onClose={onClose}
      title={cutoffBlocked ? 'Online cancellation closed' : 'Need to cancel this visit?'}
    >
      <div className="flex flex-col gap-4">
        <p className="text-[14px] text-text-muted font-medium">
          {doctor?.name ?? 'Clinic Doctor'} · {dayText} · {timeRange}
        </p>

        {cutoffBlocked ? (
          <>
            <AlertBanner
              tone="warn"
              message="Your visit starts within 30 minutes, so online cancellation has closed. Please call the clinic desk—they can help you directly."
            />
            {clinic?.contactPhone && (
              <a
                href={`tel:${clinic.contactPhone}`}
                className="w-full min-h-[48px] h-12 rounded-xl bg-primary text-on-primary font-semibold text-[16px] flex items-center justify-center gap-2 shadow-sm"
              >
                <Icon name="call" filled className="text-[20px]" />
                <span>Call {clinic.name}</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] text-[14px] font-semibold text-text-muted hover:text-text cursor-pointer"
            >
              Keep my appointment
            </button>
          </>
        ) : (
          <>
            <div className="rounded-xl bg-accent-bg text-accent-text px-3.5 py-2.5 text-[13px] font-medium flex items-center gap-2">
              <Icon name="verified_user" filled className="text-[17px] text-primary shrink-0" />
              <span>Free to cancel up to 30 minutes before your start time.</span>
            </div>

            {error && <AlertBanner tone="danger" message={error} />}

            <div>
              <button
                type="button"
                onClick={() => setShowNote(v => !v)}
                className="text-[14px] font-semibold text-primary hover:underline cursor-pointer min-h-[36px]"
              >
                {showNote ? 'Hide note' : '+ Add a note (optional)'}
              </button>
              {showNote && (
                <textarea
                  rows={2}
                  maxLength={250}
                  value={reason}
                  onChange={e => setReason(e.target.value.slice(0, 250))}
                  placeholder="Optional reason for cancelling..."
                  className="mt-2 w-full p-3 rounded-xl bg-surface border border-border-strong text-[15px] text-text focus:border-primary focus:outline-none"
                />
              )}
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <BtnDanger
                loading={submitting}
                loadingText="Cancelling..."
                disabled={!navigator.onLine}
                onClick={() => void handleCancel()}
              >
                Yes, cancel visit
              </BtnDanger>
              <div className="flex items-center justify-around pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReschedule();
                  }}
                  className="min-h-[44px] px-3 text-[14px] font-semibold text-primary hover:underline cursor-pointer"
                >
                  Reschedule instead
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-3 text-[14px] font-medium text-text-muted hover:text-text cursor-pointer"
                >
                  Keep my appointment
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </ActionSheet>
  );
}

export function RunningLateSheet({
  open,
  onClose,
  appointment,
  clinic,
  onSent,
  onReschedule,
}: {
  open: boolean;
  onClose: () => void;
  appointment: Appointment;
  clinic?: Clinic;
  onSent: () => void;
  onReschedule: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { timeRange } = formatVisitDayAndRange(
    appointment.startAt,
    appointment.endAt,
    clinic?.timezone
  );

  const handleSend = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await appointmentsApi.runningLate(appointment.id);
      onSent();
    } catch (err) {
      setError(friendlyErrorMessage(err, 'late'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ActionSheet open={open} onClose={onClose} title="Running a few minutes behind?">
      <div className="flex flex-col gap-4">
        <div className="inline-flex self-start items-center gap-2 px-3.5 py-2 rounded-full bg-warn-bg border border-warn-text/15 text-warn-text text-[13px] font-semibold tabular-nums">
          <Icon name="schedule" className="text-[17px]" />
          <span>+10 min heads-up for your {timeRange.split('–')[0]?.trim()} visit</span>
        </div>

        <p className="text-[15px] text-text-muted leading-relaxed">
          We&apos;ll let {clinic?.name ?? 'the clinic'} know you&apos;re on your way and adjust your place in the queue once you check in. Please still arrive within the clinic&apos;s grace time.
        </p>

        {error && <AlertBanner tone="danger" message={error} />}

        <div className="h-px bg-border-subtle" />

        <div className="flex flex-col gap-2.5">
          <BtnPrimary
            loading={submitting}
            loadingText="Sending note..."
            disabled={!navigator.onLine}
            onClick={() => void handleSend()}
          >
            Let clinic know (+10 min)
          </BtnPrimary>
          <div className="flex flex-col items-center gap-1 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onReschedule();
              }}
              className="min-h-[44px] px-3 text-[14px] font-semibold text-primary hover:underline cursor-pointer"
            >
              Reschedule to a later time
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3 text-[14px] font-medium text-text-muted hover:text-text cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </ActionSheet>
  );
}
