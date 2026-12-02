import { z } from 'zod';
import { visitCategories } from '../models/Appointment.js';

export const bookingBody = z.object({
  slotId: z.string().regex(/^[a-f\d]{24}$/i),
  visitCategory: z.enum(visitCategories).default('general'),
  reason: z.string().trim().max(250).optional()
}).strict();
export const appointmentParams = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }).strict();
export const idempotencyKey = z.string().min(1).max(128).regex(/^[\x21-\x7e]+$/);
export const cancelBody = z.object({ reason: z.string().trim().min(1).max(250).optional() }).strict();
export const rescheduleBody = z.object({ newSlotId: z.string().regex(/^[a-f\d]{24}$/i) }).strict();
export type BookingInput = z.infer<typeof bookingBody>;
