import type { RequestHandler } from 'express';
import { bookAppointment, getOwnAppointment } from '../services/booking.js';
import { idempotencyKey } from '../validators/appointment.js';
import { AppError } from '../utils/errors.js';

export const createAppointment: RequestHandler = async (req, res) => {
  const parsed = idempotencyKey.safeParse(req.header('Idempotency-Key'));
  if (!parsed.success) throw new AppError(400, 'VALIDATION_ERROR', 'Idempotency-Key header is required.');
  const result = await bookAppointment(req.principal!.id, res.locals.input.body, parsed.data);
  res.status(result.status).json(result.body);
};

export const getAppointment: RequestHandler = async (req, res) => {
  res.json(await getOwnAppointment(req.principal!.id, res.locals.input.params.id));
};
