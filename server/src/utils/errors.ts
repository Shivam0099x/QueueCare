export type ErrorCode = 'VALIDATION_ERROR' | 'UNAUTHORIZED' | 'TOKEN_REUSED' | 'FORBIDDEN' | 'NOT_FOUND' | 'CONTACT_TAKEN' | 'SLOT_TAKEN' | 'DUPLICATE_BOOKING' | 'IDEMPOTENCY_CONFLICT' | 'ILLEGAL_TRANSITION' | 'QUEUE_CHANGED' | 'ALREADY_CHECKED_IN' | 'CUTOFF_PASSED' | 'RATE_LIMITED' | 'DEPENDENCY_UNAVAILABLE' | 'INTERNAL_ERROR';

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: Record<string, unknown>
  ) {
    super(message);
    this.name = 'AppError';
  }
}
