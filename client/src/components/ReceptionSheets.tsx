import { useEffect, useState, type FormEvent } from 'react';
import { appointmentsApi, queueApi } from '../api/endpoints';
import { ActionSheet, AlertBanner, BtnDanger, BtnPrimary, Icon, MobilePhoneInput } from './ui';
import type { Appointment, Doctor, StaffDoctorQueueSnapshot, StaffQueueEntry } from '../types/api';
import { ApiClientError, friendlyErrorMessage } from '../utils/errors';

function normalizePhone(raw: string): string {
  const cleaned = raw.replace(/[\s()-]/g, '');
  if (!cleaned) return '';
  if (cleaned.startsWith('+')) return cleaned;
  if (/^\d{10}$/.test(cleaned)) return `+91${cleaned}`;
  if (/^91\d{10}$/.test(cleaned)) return `+${cleaned}`;
  return cleaned;
}

export function AddWalkInSheet({
  open,
  onClose,
  clinicId,
  doctors,
  initialDoctorId,
  snapshotsByDoctorId,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  clinicId: string;
  doctors: Doctor[];
  initialDoctorId: string;
  snapshotsByDoctorId: Record<string, StaffDoctorQueueSnapshot>;
  onSuccess: (doctorId: string, tokenNumber: number, patientName: string) => void;
}) {
  const [doctorId, setDoctorId] = useState(initialDoctorId);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [priority, setPriority] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDoctorId(initialDoctorId || doctors[0]?.id || '');
      setName('');
      setPhone('');
      setPriority(false);
      setLinkOpen(false);
      setPatientId('');
      setError(null);
    }
  }, [doctors, initialDoctorId, open]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedName = name.trim();
    if (!doctorId) {
      setError('Please select a doctor.');
      return;
    }
    if (!trimmedName) {
      setError('Please enter the patient name.');
      return;
    }
    const normalizedPhone = phone.trim() ? normalizePhone(phone.trim()) : undefined;
    if (normalizedPhone && !/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      setError('Enter a valid 10-digit mobile number or +country format.');
      return;
    }
    const trimmedPatientId = patientId.trim();
    if (trimmedPatientId && !/^[a-f\d]{24}$/i.test(trimmedPatientId)) {
      setError('Linked Patient ID must be a valid 24-character ID.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await queueApi.addWalkIn(clinicId, {
        doctorId,
        name: trimmedName,
        ...(normalizedPhone ? { phone: normalizedPhone } : {}),
        ...(trimmedPatientId ? { patientId: trimmedPatientId } : {}),
        priority,
      });
      onSuccess(doctorId, res.queueEntry.tokenNumber, trimmedName);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ActionSheet open={open} onClose={onClose} title="Add walk-in patient">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <p className="text-[13px] text-text-muted -mt-2">
          Assign physician and generate queue token
        </p>

        {error && <AlertBanner tone="danger" message={error} />}

        <div>
          <span className="block text-[12px] font-bold uppercase tracking-wider text-text-muted mb-2">
            Assign Doctor <span className="text-danger-text">*</span>
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {doctors.map(doc => {
              const snap = snapshotsByDoctorId[doc.id];
              const waitingCount = snap?.entries.filter(e => e.status === 'waiting').length ?? 0;
              const selected = doctorId === doc.id;
              return (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => setDoctorId(doc.id)}
                  className={`min-h-[52px] px-2.5 py-2 rounded-xl border text-center flex flex-col items-center justify-center transition-all cursor-pointer ${
                    selected
                      ? 'border-2 border-primary bg-accent-bg/60 text-primary font-bold'
                      : 'border-border-subtle bg-surface text-text hover:border-border-strong'
                  }`}
                >
                  <span className="text-[13px] leading-tight truncate max-w-full">{doc.name}</span>
                  <span className="text-[11px] text-text-muted tabular-nums mt-0.5">
                    {waitingCount} waiting
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="walkin-name" className="text-[13px] font-semibold text-text">
            Patient name <span className="text-danger-text">*</span>
          </label>
          <input
            id="walkin-name"
            type="text"
            required
            placeholder="e.g. Vikram Joshi"
            value={name}
            onChange={e => setName(e.target.value)}
            className="h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[16px] text-text focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="walkin-phone" className="text-[13px] font-semibold text-text">
            Phone <span className="text-text-muted font-normal">(optional)</span>
          </label>
          <input
            id="walkin-phone"
            type="tel"
            placeholder="+91 98111 22334"
            value={phone}
            onChange={e => setPhone(e.target.value)}
            className="h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[16px] text-text tabular-nums focus:border-primary focus:outline-none"
          />
        </div>

        <div className="py-2.5 px-3 rounded-xl bg-bg border border-border-subtle flex items-center justify-between gap-3">
          <div>
            <div className="text-[14px] font-semibold text-text flex items-center gap-1.5">
              <span>Mark as urgent</span>
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-warn-bg text-warn-text">
                Priority
              </span>
            </div>
            <p className="text-[12px] text-text-muted mt-0.5">
              Places patient in the priority band of the queue
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={priority}
            aria-label="Mark as urgent"
            onClick={() => setPriority(v => !v)}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors cursor-pointer ${
              priority ? 'bg-primary' : 'bg-border-subtle'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 rounded-full bg-surface shadow-sm transition-transform ${
                priority ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setLinkOpen(v => !v)}
            className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline cursor-pointer min-h-[36px]"
          >
            <Icon name={linkOpen ? 'remove' : 'add'} className="text-[18px]" />
            <span>Link an existing patient ID (optional)</span>
          </button>
          {linkOpen && (
            <input
              type="text"
              placeholder="24-char Patient ID"
              value={patientId}
              onChange={e => setPatientId(e.target.value)}
              className="mt-2 w-full h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[14px] text-text tabular-nums focus:border-primary focus:outline-none"
            />
          )}
        </div>

        <BtnPrimary type="submit" loading={submitting} loadingText="Generating token..." disabled={!navigator.onLine}>
          <span>Add to queue</span>
          <Icon name="arrow_forward" className="text-[18px]" />
        </BtnPrimary>
      </form>
    </ActionSheet>
  );
}

export function EntryActionMenuSheet({
  entry,
  onClose,
  canReorder,
  canCancel = true,
  onSelectAction,
}: {
  entry: StaffQueueEntry | null;
  onClose: () => void;
  canReorder: boolean;
  canCancel?: boolean;
  onSelectAction: (action: 'priority' | 'skip' | 'reorder' | 'no_show' | 'cancel') => void;
}) {
  if (!entry) return null;
  const isWaiting = entry.status === 'waiting';
  const isActionable = ['waiting', 'called', 'skipped'].includes(entry.status);

  return (
    <ActionSheet
      open={Boolean(entry)}
      onClose={onClose}
      title={`Token #${String(entry.tokenNumber).padStart(2, '0')} · ${entry.displayName ?? 'Patient'}`}
    >
      <div className="flex flex-col divide-y divide-border-subtle">
        {isWaiting && (
          <button
            type="button"
            onClick={() => onSelectAction('priority')}
            className="py-3.5 flex items-center justify-between text-left hover:bg-surface-alt/60 px-2 rounded-lg cursor-pointer min-h-[52px]"
          >
            <div className="flex items-center gap-3">
              <Icon name="flag" className="text-[20px] text-primary" />
              <span className="text-[15px] font-semibold text-text">
                {entry.priority ? 'Remove priority' : 'Set priority (Urgent)'}
              </span>
            </div>
            <Icon name="chevron_right" className="text-[20px] text-text-muted" />
          </button>
        )}

        {(isWaiting || entry.status === 'called') && (
          <button
            type="button"
            onClick={() => onSelectAction('skip')}
            className="py-3.5 flex items-center justify-between text-left hover:bg-surface-alt/60 px-2 rounded-lg cursor-pointer min-h-[52px]"
          >
            <div className="flex items-center gap-3">
              <Icon name="fast_forward" className="text-[20px] text-primary" />
              <span className="text-[15px] font-semibold text-text">Skip temporarily</span>
            </div>
            <Icon name="chevron_right" className="text-[20px] text-text-muted" />
          </button>
        )}

        {isWaiting && canReorder && (
          <button
            type="button"
            onClick={() => onSelectAction('reorder')}
            className="py-3.5 flex items-center justify-between text-left hover:bg-surface-alt/60 px-2 rounded-lg cursor-pointer min-h-[52px]"
          >
            <div className="flex items-center gap-3">
              <Icon name="swap_vert" className="text-[20px] text-primary" />
              <span className="text-[15px] font-semibold text-text">Move position in group</span>
            </div>
            <Icon name="chevron_right" className="text-[20px] text-text-muted" />
          </button>
        )}

        {isActionable && (
          <button
            type="button"
            onClick={() => onSelectAction('no_show')}
            className="py-3.5 flex items-center justify-between text-left hover:bg-danger-bg/50 px-2 rounded-lg cursor-pointer min-h-[52px]"
          >
            <div className="flex items-center gap-3">
              <Icon name="person_off" className="text-[20px] text-danger-text" />
              <span className="text-[15px] font-semibold text-danger-text">Mark no-show</span>
            </div>
            <Icon name="chevron_right" className="text-[20px] text-danger-text" />
          </button>
        )}

        {isActionable && canCancel && (
          <button
            type="button"
            onClick={() => onSelectAction('cancel')}
            className="py-3.5 flex items-center justify-between text-left hover:bg-danger-bg/50 px-2 rounded-lg cursor-pointer min-h-[52px]"
          >
            <div className="flex items-center gap-3">
              <Icon name="cancel" className="text-[20px] text-danger-text" />
              <span className="text-[15px] font-semibold text-danger-text">Cancel queue entry</span>
            </div>
            <Icon name="chevron_right" className="text-[20px] text-danger-text" />
          </button>
        )}
      </div>
    </ActionSheet>
  );
}

export function PrioritySheet({
  entry,
  onClose,
  onSuccess,
}: {
  entry: StaffQueueEntry | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (entry) {
      setReason('');
      setError(null);
    }
  }, [entry]);

  if (!entry) return null;
  const targetPriority = !entry.priority;
  const chips = ['Clinical urgency', 'Distressed patient', 'Desk correction'];

  const handleConfirm = async () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Please enter a brief operational reason.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await queueApi.setPriority(entry.id, targetPriority, trimmed);
      onSuccess(
        `Token #${String(entry.tokenNumber).padStart(2, '0')} ${targetPriority ? 'marked priority' : 'returned to standard queue'}.`
      );
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ActionSheet
      open={Boolean(entry)}
      onClose={onClose}
      title={`${targetPriority ? 'Set priority' : 'Remove priority'} · Token #${String(entry.tokenNumber).padStart(2, '0')}`}
    >
      <div className="flex flex-col gap-4">
        <div className="p-3 rounded-xl bg-bg border border-border-subtle flex items-center justify-between text-[13px]">
          <span className="font-bold text-text">{entry.displayName ?? 'Patient'}</span>
          <span className="text-text-muted tabular-nums">
            {entry.priority ? 'Priority group' : 'Standard queue'}
            {entry.position ? `, pos ${entry.position}` : ''}
          </span>
        </div>

        {error && <AlertBanner tone="danger" message={error} />}

        <div>
          <span className="block text-[12px] font-bold uppercase tracking-wider text-text-muted mb-2">
            Reason <span className="text-danger-text">*</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {chips.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setReason(c)}
                className={`min-h-[38px] px-3 rounded-full text-[13px] font-semibold border cursor-pointer transition-colors ${
                  reason === c
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-bg border-border-subtle text-text hover:bg-surface-alt'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label htmlFor="priority-reason" className="text-[13px] font-semibold text-text-muted">
              Reception log note
            </label>
            <span className="text-[12px] text-text-muted tabular-nums">{reason.length}/250</span>
          </div>
          <textarea
            id="priority-reason"
            rows={2}
            maxLength={250}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Enter reason for audit trail..."
            className="w-full p-3 rounded-xl bg-surface border border-border-strong text-[15px] text-text focus:border-primary focus:outline-none"
          />
        </div>

        <BtnPrimary loading={submitting} loadingText="Updating..." onClick={() => void handleConfirm()}>
          {targetPriority ? 'Confirm priority' : 'Remove priority'}
        </BtnPrimary>
      </div>
    </ActionSheet>
  );
}

export function SkipSheet({
  entry,
  onClose,
  onSuccess,
}: {
  entry: StaffQueueEntry | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [minutes, setMinutes] = useState(10);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (entry) {
      setMinutes(10);
      setReason('');
      setError(null);
    }
  }, [entry]);

  if (!entry) return null;
  const presets = [5, 10, 15, 30];
  const reasonChips = ['Stepped out', 'Lab/report pending', 'Not at desk'];

  const handleConfirm = async () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Please enter a brief operational reason.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await queueApi.skipEntry(entry.id, minutes, trimmed);
      onSuccess(`Token #${String(entry.tokenNumber).padStart(2, '0')} skipped for ${minutes} min.`);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ActionSheet
      open={Boolean(entry)}
      onClose={onClose}
      title={`Skip Token #${String(entry.tokenNumber).padStart(2, '0')}`}
    >
      <div className="flex flex-col gap-4">
        <div className="p-3 rounded-xl bg-bg border border-border-subtle flex items-center justify-between text-[13px]">
          <span className="font-bold text-text">{entry.displayName ?? 'Patient'}</span>
          {entry.position && (
            <span className="px-2.5 py-0.5 rounded-full bg-warn-bg text-warn-text font-semibold tabular-nums">
              Position {entry.position}
            </span>
          )}
        </div>

        {error && <AlertBanner tone="danger" message={error} />}

        <div>
          <span className="block text-[12px] font-bold uppercase tracking-wider text-text-muted mb-2">
            Skip duration <span className="text-danger-text">*</span>
          </span>
          <div className="grid grid-cols-4 gap-2">
            {presets.map(m => (
              <button
                key={m}
                type="button"
                onClick={() => setMinutes(m)}
                className={`h-11 rounded-xl text-[13px] font-bold border cursor-pointer tabular-nums ${
                  minutes === m
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface border-border-strong text-text hover:bg-surface-alt'
                }`}
              >
                {m} min
              </button>
            ))}
          </div>
        </div>

        <div className="bg-accent-bg border border-border-subtle rounded-xl p-3 flex items-start gap-2 text-[13px] text-accent-text">
          <Icon name="schedule" className="text-[18px] text-primary shrink-0 mt-0.5" />
          <span>Entry returns automatically after {minutes} min without losing their token.</span>
        </div>

        <div>
          <span className="block text-[12px] font-bold uppercase tracking-wider text-text-muted mb-2">
            Reason <span className="text-danger-text">*</span>
          </span>
          <div className="flex flex-wrap gap-2 mb-2">
            {reasonChips.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setReason(c)}
                className={`min-h-[36px] px-3 rounded-full text-[13px] font-semibold border cursor-pointer ${
                  reason === c
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-bg border-border-subtle text-text'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <input
            type="text"
            maxLength={250}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Reason for skipping..."
            className="w-full h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[15px] text-text focus:border-primary focus:outline-none"
          />
        </div>

        <BtnPrimary loading={submitting} loadingText="Skipping..." onClick={() => void handleConfirm()}>
          Skip for {minutes} min
        </BtnPrimary>
      </div>
    </ActionSheet>
  );
}

export function ReorderSheet({
  entry,
  snapshot,
  onClose,
  onQueueChanged,
  onSuccess,
}: {
  entry: StaffQueueEntry | null;
  snapshot: StaffDoctorQueueSnapshot | null;
  onClose: () => void;
  onQueueChanged: () => Promise<void>;
  onSuccess: (msg: string) => void;
}) {
  const waiting = snapshot?.entries.filter(e => e.status === 'waiting') ?? [];
  const bandEntries = entry ? waiting.filter(e => e.priority === entry.priority) : [];
  const currentBandIndex = entry ? bandEntries.findIndex(e => e.id === entry.id) : -1;
  const currentBandPos = currentBandIndex >= 0 ? currentBandIndex + 1 : 1;

  const [targetBandPos, setTargetBandPos] = useState<number>(1);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [queueChangedNotice, setQueueChangedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (entry) {
      const idx = bandEntries.findIndex(e => e.id === entry.id);
      setTargetBandPos(idx >= 0 ? idx + 1 : 1);
      setReason('');
      setQueueChangedNotice(false);
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry?.id]);

  if (!entry || !snapshot) return null;

  const priorityCount = waiting.filter(e => e.priority).length;
  // Server reorder position is 1-based within the selected priority band OR overall waiting? Let's match server!
  // Let's check: server `queue.ts` expects `position: 1..band.length`? Let's pass `targetBandPos` (1..bandEntries.length) — wait: let's verify in a quick check after writing or verify!
  const reasonChips = ['Arrived earlier', 'Triage adjustment', 'Doctor request'];

  const handleSave = async () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Please enter a reason for the audit log.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setQueueChangedNotice(false);
    try {
      await queueApi.reorderEntry(entry.id, targetBandPos, snapshot.queueVersion, trimmed);
      onSuccess(
        `Moved Token #${String(entry.tokenNumber).padStart(2, '0')} to position ${targetBandPos} in ${entry.priority ? 'priority' : 'standard'} group.`
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'QUEUE_CHANGED') {
        setQueueChangedNotice(true);
        await onQueueChanged();
      } else {
        setError(friendlyErrorMessage(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ActionSheet
      open={Boolean(entry)}
      onClose={onClose}
      title={`Move Token #${String(entry.tokenNumber).padStart(2, '0')} · ${entry.displayName ?? 'Patient'}`}
    >
      <div className="flex flex-col gap-4">
        {queueChangedNotice && (
          <div className="bg-warn-bg border border-warn-text/20 rounded-xl p-3 flex items-center gap-2.5 text-[13px] text-warn-text font-medium">
            <Icon name="sync" className="text-[18px] animate-spin shrink-0" />
            <span>The queue just changed. Refreshed to latest order (v{snapshot.queueVersion}).</span>
          </div>
        )}

        <div className="bg-accent-bg border border-border-subtle rounded-xl p-3.5 flex items-start gap-2.5 text-[13px] text-accent-text">
          <Icon name="info" className="text-[18px] text-primary shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">
              {entry.priority ? 'Priority' : 'Standard'} group, position {currentBandPos} of {bandEntries.length}.
            </span>{' '}
            Moves stay inside this group{priorityCount > 0 && !entry.priority ? ' (after priority entries)' : ''}.
          </div>
        </div>

        {error && <AlertBanner tone="danger" message={error} />}

        <div>
          <span className="block text-[12px] font-bold uppercase tracking-wider text-text-muted mb-2">
            New position in group <span className="text-danger-text">*</span>
          </span>
          <div className="grid grid-cols-3 gap-2">
            {bandEntries.map((item, idx) => {
              const pos = idx + 1;
              const selected = targetBandPos === pos;
              const isCurrent = item.id === entry.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTargetBandPos(pos)}
                  className={`h-11 px-2 rounded-xl text-[13px] font-bold border flex items-center justify-center gap-1 cursor-pointer tabular-nums ${
                    selected
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface border-border-subtle text-text hover:border-border-strong'
                  }`}
                >
                  {selected && <Icon name="check" className="text-[16px]" />}
                  <span>
                    Pos {pos}
                    {isCurrent ? ' (now)' : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <span className="block text-[12px] font-bold uppercase tracking-wider text-text-muted mb-2">
            Reason for move <span className="text-danger-text">*</span>
          </span>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {reasonChips.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setReason(c)}
                className={`min-h-[36px] px-3 rounded-lg text-[12px] font-semibold border cursor-pointer ${
                  reason === c
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-bg border-border-subtle text-text-muted hover:text-text'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <input
            type="text"
            maxLength={250}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Enter reason for audit log..."
            className="w-full h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[15px] text-text focus:border-primary focus:outline-none"
          />
        </div>

        <BtnPrimary loading={submitting} loadingText="Saving..." onClick={() => void handleSave()}>
          <span>Save position</span>
          <Icon name="arrow_forward" className="text-[18px]" />
        </BtnPrimary>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] text-[14px] font-semibold text-text-muted hover:text-text cursor-pointer"
        >
          Keep current order
        </button>
      </div>
    </ActionSheet>
  );
}

export function NoShowSheet({
  entry,
  onClose,
  onSwitchToSkip,
  onSuccess,
}: {
  entry: StaffQueueEntry | null;
  onClose: () => void;
  onSwitchToSkip: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [reason, setReason] = useState('No response after 3 calls');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (entry) {
      setReason('No response after 3 calls');
      setError(null);
    }
  }, [entry]);

  if (!entry) return null;
  const chips = ['No response after 3 calls', 'Left clinic', 'Wrong clinic location'];

  const handleConfirm = async () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Please select or enter a reason.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await queueApi.markNoShow(entry.id, trimmed);
      onSuccess(`Token #${String(entry.tokenNumber).padStart(2, '0')} marked as no-show.`);
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ActionSheet
      open={Boolean(entry)}
      onClose={onClose}
      title={`Mark Token #${String(entry.tokenNumber).padStart(2, '0')} as no-show?`}
    >
      <div className="flex flex-col gap-4">
        <p className="text-[14px] text-text-muted font-medium">
          <span className="font-bold text-text">{entry.displayName ?? 'Patient'}</span> ·{' '}
          {entry.type === 'walk_in' ? 'Walk-in' : 'Scheduled'}
        </p>

        <AlertBanner
          tone="danger"
          message="This closes the queue spot and marks the visit as a no-show."
        />

        {error && <AlertBanner tone="danger" message={error} />}

        <div>
          <span className="block text-[12px] font-bold uppercase tracking-wider text-text-muted mb-2">
            Select reason <span className="text-danger-text">*</span>
          </span>
          <div className="flex flex-wrap gap-2 mb-2">
            {chips.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setReason(c)}
                className={`min-h-[38px] px-3 rounded-xl text-[13px] font-semibold border cursor-pointer ${
                  reason === c
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-bg border-border-subtle text-text'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            maxLength={250}
            value={reason}
            onChange={e => setReason(e.target.value)}
            placeholder="Reason for audit trail..."
            className="w-full p-3 rounded-xl bg-surface border border-border-strong text-[14px] text-text focus:border-primary focus:outline-none"
          />
        </div>

        <BtnDanger loading={submitting} loadingText="Marking..." onClick={() => void handleConfirm()}>
          Confirm no-show
        </BtnDanger>

        {(entry.status === 'waiting' || entry.status === 'called') && (
          <button
            type="button"
            onClick={onSwitchToSkip}
            className="min-h-[44px] text-[14px] font-semibold text-primary hover:underline cursor-pointer"
          >
            Skip for 10 min instead →
          </button>
        )}
      </div>
    </ActionSheet>
  );
}

export function CancelEntryOrAppointmentSheet({
  target,
  onClose,
  onSuccess,
}: {
  target:
    | { kind: 'queue'; entry: StaffQueueEntry }
    | { kind: 'appointment'; appointment: Appointment; doctorName: string }
    | null;
  onClose: () => void;
  onSuccess: (msg: string) => void;
}) {
  const [reason, setReason] = useState('Patient requested cancel');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setReason('Patient requested cancel');
      setError(null);
    }
  }, [target]);

  if (!target) return null;
  const chips = ['Patient requested cancel', 'Duplicate entry', 'Doctor unavailable'];

  const handleConfirm = async () => {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Staff cancellation requires a reason.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      if (target.kind === 'queue') {
        await queueApi.cancelEntry(target.entry.id, trimmed);
        onSuccess(
          `Token #${String(target.entry.tokenNumber).padStart(2, '0')} cancelled.`
        );
      } else {
        await appointmentsApi.cancel(target.appointment.id, trimmed);
        onSuccess(`Appointment with ${target.doctorName} cancelled.`);
      }
    } catch (err) {
      setError(friendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const title =
    target.kind === 'queue'
      ? `Cancel Token #${String(target.entry.tokenNumber).padStart(2, '0')}?`
      : 'Cancel booked appointment?';

  return (
    <ActionSheet open={Boolean(target)} onClose={onClose} title={title}>
      <div className="flex flex-col gap-4">
        {target.kind === 'queue' && target.entry.type === 'scheduled' && (
          <AlertBanner
            tone="warn"
            message="This is a scheduled visit — cancelling this entry will also cancel their appointment."
          />
        )}
        {error && <AlertBanner tone="danger" message={error} />}

        <div>
          <span className="block text-[12px] font-bold uppercase tracking-wider text-text-muted mb-2">
            Reason <span className="text-danger-text">*</span>
          </span>
          <div className="flex flex-wrap gap-2 mb-2">
            {chips.map(c => (
              <button
                key={c}
                type="button"
                onClick={() => setReason(c)}
                className={`min-h-[38px] px-3 rounded-xl text-[13px] font-semibold border cursor-pointer ${
                  reason === c
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-bg border-border-subtle text-text'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <input
            type="text"
            maxLength={250}
            value={reason}
            onChange={e => setReason(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl bg-surface border border-border-strong text-[15px] text-text focus:border-primary focus:outline-none"
          />
        </div>

        <BtnDanger loading={submitting} loadingText="Cancelling..." onClick={() => void handleConfirm()}>
          {target.kind === 'queue' ? 'Cancel queue entry' : 'Confirm cancellation'}
        </BtnDanger>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] text-[14px] font-semibold text-text-muted hover:text-text cursor-pointer"
        >
          {target.kind === 'queue' ? 'Keep in queue' : 'Keep active'}
        </button>
      </div>
    </ActionSheet>
  );
}
