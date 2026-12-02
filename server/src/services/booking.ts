import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import { withTransaction } from '../config/db.js';
import { Appointment, activeAppointmentStatuses } from '../models/Appointment.js';
import { Clinic } from '../models/Clinic.js';
import { Doctor } from '../models/Doctor.js';
import { IdempotencyRecord } from '../models/IdempotencyRecord.js';
import { OutboxEvent } from '../models/OutboxEvent.js';
import { Slot } from '../models/Slot.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import type { BookingInput } from '../validators/appointment.js';

const scope = 'POST /appointments';
export interface BookingResult { status: number; body: Record<string, unknown> }
export interface BookingHooks { afterSlotReserved?: () => Promise<void> }

const requestHash = (input: BookingInput) => createHash('sha256').update(JSON.stringify({ slotId: input.slotId.toLowerCase(), visitCategory: input.visitCategory, reason: input.reason ?? null })).digest('hex');
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const isDuplicateKey = (error: unknown): error is { code: number; keyPattern?: Record<string, number> } => typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
const isTransient = (error: unknown) => typeof error === 'object' && error !== null && 'hasErrorLabel' in error && typeof error.hasErrorLabel === 'function' && error.hasErrorLabel('TransientTransactionError');

export function appointmentProjection(appointment: { _id: unknown; slotId: unknown; clinicId: unknown; doctorId: unknown; startAt: Date; endAt: Date; status: string; visitCategory: string; reason?: string | null }) {
  return {
    id: String(appointment._id), slotId: String(appointment.slotId), clinicId: String(appointment.clinicId), doctorId: String(appointment.doctorId),
    startAt: appointment.startAt.toISOString(), endAt: appointment.endAt.toISOString(), status: appointment.status,
    visitCategory: appointment.visitCategory, ...(appointment.reason ? { reason: appointment.reason } : {})
  };
}

async function priorResult(patientId: string, key: string, hash: string): Promise<BookingResult | null> {
  const prior = await IdempotencyRecord.findOne({ actorId: patientId, scope, key });
  if (!prior) return null;
  if (prior.requestHash !== hash) throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'This key was used for a different request.');
  return { status: prior.responseStatus, body: prior.responseBody as Record<string, unknown> };
}

export async function bookAppointment(patientId: string, input: BookingInput, key: string, hooks: BookingHooks = {}): Promise<BookingResult> {
  const hash = requestHash(input);
  const existing = await priorResult(patientId, key, hash);
  if (existing) return existing;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await withTransaction(async session => {
        const locked = await User.updateOne({ _id: patientId, role: 'patient', active: true }, { $inc: { bookingLockVersion: 1 } }, { session });
        if (locked.matchedCount !== 1) throw new AppError(401, 'UNAUTHORIZED', 'Account is unavailable.');
        const slot = await Slot.findById(input.slotId).session(session);
        if (!slot) throw new AppError(404, 'NOT_FOUND', 'Slot not found.');
        if (slot.status !== 'available' || slot.startAt <= new Date()) throw new AppError(409, 'SLOT_TAKEN', 'This time is no longer available.');
        const [clinic, doctor] = await Promise.all([Clinic.findById(slot.clinicId).session(session), Doctor.findById(slot.doctorId).session(session)]);
        if (!clinic?.active || !doctor?.active || String(doctor.clinicId) !== String(slot.clinicId)) throw new AppError(404, 'NOT_FOUND', 'Slot not found.');
        const sameDoctorDay = await Appointment.exists({ patientId, doctorId: slot.doctorId, clinicLocalDate: slot.clinicLocalDate, status: { $in: activeAppointmentStatuses } }).session(session);
        if (sameDoctorDay) throw new AppError(409, 'DUPLICATE_BOOKING', 'You already have an appointment with this doctor today.');
        const overlap = await Appointment.exists({ patientId, startAt: { $lt: slot.endAt }, endAt: { $gt: slot.startAt }, status: { $in: activeAppointmentStatuses } }).session(session);
        if (overlap) throw new AppError(409, 'DUPLICATE_BOOKING', 'You already have an overlapping appointment.');
        const appointmentId = new Types.ObjectId();
        const reserved = await Slot.findOneAndUpdate({ _id: slot._id, status: 'available' }, { $set: { status: 'booked', appointmentId } }, { session, returnDocument: 'after' });
        if (!reserved) throw new AppError(409, 'SLOT_TAKEN', 'This time is no longer available.');
        await hooks.afterSlotReserved?.();
        const [appointment] = await Appointment.create([{
          _id: appointmentId, clinicId: slot.clinicId, doctorId: slot.doctorId, patientId, slotId: slot._id,
          clinicLocalDate: slot.clinicLocalDate, startAt: slot.startAt, endAt: slot.endAt, status: 'booked',
          visitCategory: input.visitCategory, ...(input.reason ? { reason: input.reason } : {})
        }], { session });
        if (!appointment) throw new Error('Appointment insert failed');
        const body = { appointment: appointmentProjection(appointment) };
        await IdempotencyRecord.create([{ actorId: patientId, scope, key, requestHash: hash, responseStatus: 201, responseBody: body, expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) }], { session });
        await OutboxEvent.create([{ eventKey: `appointment:${appointmentId}:booked`, aggregate: 'appointment', aggregateId: appointmentId, kind: 'booked', payload: { appointmentId: String(appointmentId) }, nextAttemptAt: new Date() }], { session });
        return { status: 201, body };
      });
    } catch (error) {
      const replay = await priorResult(patientId, key, hash);
      if (replay) return replay;
      if (isDuplicateKey(error)) {
        if (error.keyPattern?.slotId) throw new AppError(409, 'SLOT_TAKEN', 'This time is no longer available.');
        if (error.keyPattern?.patientId) throw new AppError(409, 'DUPLICATE_BOOKING', 'You already have an appointment with this doctor today.');
      }
      if (isTransient(error)) {
        const slot = await Slot.findById(input.slotId).select('status');
        if (slot?.status !== 'available') throw new AppError(409, 'SLOT_TAKEN', 'This time is no longer available.');
        if (attempt < 4) { await delay(10 + Math.floor(Math.random() * 20) * (attempt + 1)); continue; }
        throw new AppError(503, 'DEPENDENCY_UNAVAILABLE', 'Please retry this booking.');
      }
      throw error;
    }
  }
  throw new AppError(503, 'DEPENDENCY_UNAVAILABLE', 'Please retry this booking.');
}

export async function getOwnAppointment(patientId: string, appointmentId: string) {
  const appointment = await Appointment.findOne({ _id: appointmentId, patientId });
  if (!appointment) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  return { appointment: appointmentProjection(appointment) };
}
