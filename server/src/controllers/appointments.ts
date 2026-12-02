import type { RequestHandler } from 'express';
import { bookAppointment } from '../services/booking.js';
import { listAppointments, readAppointment } from '../services/management.js';
import { cancelAppointment, rescheduleAppointment } from '../services/appointmentChanges.js';
import { checkIn } from '../services/queue.js';
import type { AppConfig } from '../config/env.js';
import { idempotencyKey } from '../validators/appointment.js';
import { AppError } from '../utils/errors.js';

export const createAppointment: RequestHandler = async (req, res) => {
  const parsed = idempotencyKey.safeParse(req.header('Idempotency-Key'));
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Idempotency-Key header is required.');
  const result = await bookAppointment(req.principal!.id, res.locals.input.body, parsed.data);
  res.status(result.status).json(result.body);
};

export const getAppointment: RequestHandler = async (req, res) => {
  res.json(await readAppointment(req.principal!, res.locals.input.params.id));
};

export const getAppointments: RequestHandler = async (req, res) => res.json(await listAppointments(req.principal!, res.locals.input.query));

export function appointmentActionControllers(config: AppConfig) {
  const cancel: RequestHandler = async (req, res) => res.json(await cancelAppointment(res.locals.input.params.id, req.principal!, res.locals.input.body.reason, config));
  const reschedule: RequestHandler = async (req, res) => {
    const parsed = idempotencyKey.safeParse(req.header('Idempotency-Key'));
    if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Idempotency-Key header is required.');
    const result = await rescheduleAppointment(res.locals.input.params.id, req.principal!, res.locals.input.body.newSlotId, parsed.data);
    res.status(result.status).json(result.body);
  };
  const checkInAppointment: RequestHandler = async (req, res) => res.json(await checkIn(res.locals.input.params.id, req.principal!, config));
  return { cancel, reschedule, checkInAppointment };
}
