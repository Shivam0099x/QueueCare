import type { ApiErrorEnvelope } from '../types/api';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;
  readonly requestId?: string;

  constructor(status: number, code: string, message: string, details?: Record<string, unknown>, requestId?: string) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

export function isApiErrorEnvelope(value: unknown): value is ApiErrorEnvelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as ApiErrorEnvelope).error?.code === 'string'
  );
}

/** Maps backend error codes to warm, non-blaming patient-facing guidance per UI.md §8. */
export function friendlyErrorMessage(err: unknown, context?: 'login' | 'register' | 'booking' | 'reschedule' | 'cancel' | 'checkin' | 'late' | 'feedback' | 'profile'): string {
  if (!(err instanceof ApiClientError)) {
    if (!navigator.onLine) {
      return 'You appear to be offline. Please check your connection and try again.';
    }
    return 'Something went wrong on our end. Please try again in a moment.';
  }

  switch (err.code) {
    case 'SLOT_TAKEN':
      return context === 'reschedule'
        ? 'That new time was just taken. Good news: your original booking is still intact.'
        : 'Someone else just booked that time a moment ago. Let’s pick another open slot.';
    case 'DUPLICATE_BOOKING':
      return err.message || 'You already have an active visit overlapping this time or with this doctor today.';
    case 'CUTOFF_PASSED':
      return 'Your visit starts within 30 minutes, so online cancellation has closed. Please call the clinic desk—they can help you directly.';
    case 'ILLEGAL_TRANSITION':
      if (context === 'checkin') return err.message || 'Check-in isn’t open for this visit right now. Please speak with clinic reception if you need help.';
      if (context === 'late') return 'A running-late heads-up can only be sent once before your scheduled start time.';
      if (context === 'feedback') return 'Your feedback for this visit was already saved. Thank you!';
      if (context === 'reschedule') return 'Checked-in or closed visits cannot be rescheduled online.';
      return err.message || 'This action is no longer available for the current status of your visit.';
    case 'ALREADY_CHECKED_IN':
      return 'You’re already checked in! Taking you to your live token now.';
    case 'QUEUE_CHANGED':
      return 'The queue just changed. Refreshing the latest order.';
    case 'IDEMPOTENCY_CONFLICT':
      return 'Your booking selection changed while retrying. Please tap confirm once more.';
    case 'CONTACT_TAKEN':
      return context === 'register'
        ? 'An account with this contact already exists. Sign in instead.'
        : 'That email or phone is already linked to another account.';
    case 'UNAUTHORIZED':
      return context === 'login'
        ? 'That contact or password didn’t match. Please try again.'
        : 'For your security, please sign in again to continue.';
    case 'TOKEN_REUSED':
      return 'For your security, please sign in again to continue.';
    case 'FORBIDDEN':
      return 'This view isn’t available for your account.';
    case 'NOT_FOUND':
      return 'We couldn’t find that record—it may have moved or expired.';
    case 'RATE_LIMITED':
      return 'Too many quick attempts. Please wait a couple of minutes before trying again.';
    case 'DEPENDENCY_UNAVAILABLE':
      return 'Our booking service is taking a brief breath. Please try again in a few seconds—no duplicate booking was made.';
    case 'VALIDATION_ERROR':
      return err.message || 'Please check the highlighted field and try again.';
    default:
      return err.message || 'Something went wrong on our end. Please try again in a moment.';
  }
}
