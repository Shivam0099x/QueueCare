import { AppError } from '../utils/errors.js';

const allowed: Record<string, readonly string[]> = {
  booked: ['checked_in', 'cancelled', 'no_show'],
  checked_in: ['in_consultation', 'cancelled', 'no_show'],
  in_consultation: ['completed'],
  completed: [], cancelled: [], no_show: []
};

export function assertAppointmentTransition(from: string, to: string): void {
  if (!allowed[from]?.includes(to)) throw new AppError(409, 'ILLEGAL_TRANSITION', `Cannot move appointment from ${from} to ${to}.`);
}
