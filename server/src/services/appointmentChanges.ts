import { createHash } from 'node:crypto';
import { Types } from 'mongoose';
import { withTransaction } from '../config/db.js';
import { Appointment, activeAppointmentStatuses } from '../models/Appointment.js';
import { Clinic } from '../models/Clinic.js';
import { Doctor } from '../models/Doctor.js';
import { IdempotencyRecord } from '../models/IdempotencyRecord.js';
import { QueueEntry } from '../models/QueueEntry.js';
import { Slot } from '../models/Slot.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { appointmentProjection, type BookingResult } from './booking.js';
import { lockQueueDay, recordAppointmentEvent, recordQueueMutation } from './queueCore.js';
import type { Principal } from '../middleware/auth.js';
import type { AppConfig } from '../config/env.js';

function authorized(appointment: InstanceType<typeof Appointment>, actor: Principal, staffAllowed: boolean) {
  if (actor.role === 'patient') return String(appointment.patientId) === actor.id;
  return staffAllowed && ['receptionist', 'clinic_admin'].includes(actor.role) && String(appointment.clinicId) === actor.clinicId;
}

export async function cancelAppointment(id: string, actor: Principal, reason: string | undefined, config: AppConfig) {
  const initial = await Appointment.findById(id);
  if (!initial || !authorized(initial, actor, true)) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  if (actor.role !== 'patient' && !reason) throw new AppError(400, 'VALIDATION_ERROR', 'Staff cancellation requires a reason.');
  return withTransaction(async session => {
    let entry;
    if (initial.queueEntryId) {
      entry = await QueueEntry.findById(initial.queueEntryId).session(session);
      if (entry && !await lockQueueDay(entry.queueDayId, session)) throw new AppError(409, 'ILLEGAL_TRANSITION', 'Queue is closed.');
    }
    await User.updateOne({ _id: initial.patientId }, { $inc: { bookingLockVersion: 1 } }, { session });
    const appointment = await Appointment.findById(id).session(session);
    if (!appointment) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
    if (appointment.status === 'cancelled') return { appointment: { id, status: 'cancelled', cancelledAt: appointment.cancelledAt?.toISOString() ?? null } };
    if (!['booked', 'checked_in'].includes(appointment.status)) throw new AppError(409, 'ILLEGAL_TRANSITION', 'Appointment cannot be cancelled.');
    const now = new Date();
    if (actor.role === 'patient' && now.getTime() >= appointment.startAt.getTime() - config.SELF_CANCEL_CUTOFF_MINUTES * 60_000) throw new AppError(403, 'CUTOFF_PASSED', 'Self-cancellation window has closed.');
    appointment.status = 'cancelled'; appointment.cancelledAt = now; await appointment.save({ session });
    const future = appointment.startAt > now;
    await Slot.updateOne({ _id: appointment.slotId, appointmentId: appointment._id }, { $set: { status: future ? 'available' : 'blocked' }, $unset: { appointmentId: 1 } }, { session });
    let queueVersion: number | undefined;
    if (entry && ['waiting', 'called', 'skipped'].includes(entry.status)) {
      const before = { status: entry.status, tokenNumber: entry.tokenNumber };
      entry.status = 'cancelled'; entry.cancelledAt = now; await entry.save({ session });
      queueVersion = await recordQueueMutation(entry.queueDayId, entry._id, new Types.ObjectId(actor.id), 'appointment_cancelled', before, { status: 'cancelled', tokenNumber: entry.tokenNumber }, session, reason);
    }
    await recordAppointmentEvent(appointment._id, 'cancelled', session);
    return { appointment: { id, status: 'cancelled', cancelledAt: now.toISOString() }, ...(queueVersion !== undefined ? { queueVersion } : {}) };
  });
}

export async function rescheduleAppointment(id: string, actor: Principal, newSlotId: string, key: string, hooks: { afterNewSlotReserved?: () => Promise<void> } = {}): Promise<BookingResult> {
  const initial = await Appointment.findById(id);
  if (!initial || !authorized(initial, actor, true)) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  const scope = `POST /appointments/${id}/reschedule`;
  const hash = createHash('sha256').update(newSlotId.toLowerCase()).digest('hex');
  const prior = await IdempotencyRecord.findOne({ actorId: actor.id, scope, key });
  if (prior) {
    if (prior.requestHash !== hash) throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'This key was used for a different request.');
    return { status: prior.responseStatus, body: prior.responseBody as Record<string, unknown> };
  }
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      return await withTransaction(async session => {
        await User.updateOne({ _id: initial.patientId }, { $inc: { bookingLockVersion: 1 } }, { session });
        const appointment = await Appointment.findById(id).session(session);
        if (!appointment || appointment.status !== 'booked') throw new AppError(409, 'ILLEGAL_TRANSITION', 'Only booked appointments can be rescheduled.');
        if (String(appointment.slotId) === newSlotId) throw new AppError(409, 'ILLEGAL_TRANSITION', 'Choose a different slot.');
        const target = await Slot.findById(newSlotId).session(session);
        if (!target) throw new AppError(404, 'NOT_FOUND', 'Slot not found.');
        if (target.status !== 'available' || target.startAt <= new Date()) throw new AppError(409, 'SLOT_TAKEN', 'This time is no longer available.');
        const [clinic, doctor] = await Promise.all([Clinic.findById(target.clinicId).session(session), Doctor.findById(target.doctorId).session(session)]);
        if (!clinic?.active || !doctor?.active || String(doctor.clinicId) !== String(target.clinicId)) throw new AppError(404, 'NOT_FOUND', 'Slot not found.');
        const duplicate = await Appointment.exists({ _id: { $ne: appointment._id }, patientId: appointment.patientId, doctorId: target.doctorId, clinicLocalDate: target.clinicLocalDate, status: { $in: activeAppointmentStatuses } }).session(session);
        const overlap = await Appointment.exists({ _id: { $ne: appointment._id }, patientId: appointment.patientId, startAt: { $lt: target.endAt }, endAt: { $gt: target.startAt }, status: { $in: activeAppointmentStatuses } }).session(session);
        if (duplicate || overlap) throw new AppError(409, 'DUPLICATE_BOOKING', 'You already have an appointment at that time.');
        const reserved = await Slot.findOneAndUpdate({ _id: target._id, status: 'available' }, { $set: { status: 'booked', appointmentId: appointment._id } }, { session, returnDocument: 'after' });
        if (!reserved) throw new AppError(409, 'SLOT_TAKEN', 'This time is no longer available.');
        await hooks.afterNewSlotReserved?.();
        const oldSlotId = appointment.slotId;
        appointment.rescheduleHistory.push({ fromSlotId: oldSlotId, toSlotId: target._id, at: new Date(), actorId: new Types.ObjectId(actor.id) });
        appointment.slotId = target._id; appointment.clinicId = target.clinicId; appointment.doctorId = target.doctorId;
        appointment.clinicLocalDate = target.clinicLocalDate; appointment.startAt = target.startAt; appointment.endAt = target.endAt;
        await appointment.save({ session });
        const oldSlot = await Slot.findById(oldSlotId).session(session);
        await Slot.updateOne({ _id: oldSlotId, appointmentId: appointment._id }, { $set: { status: oldSlot && oldSlot.startAt > new Date() ? 'available' : 'blocked' }, $unset: { appointmentId: 1 } }, { session });
        const body = { appointment: { ...appointmentProjection(appointment), rescheduleHistory: appointment.rescheduleHistory.map(item => ({ fromSlotId: String(item.fromSlotId), toSlotId: String(item.toSlotId), at: item.at?.toISOString() ?? null, actorId: String(item.actorId) })) } };
        await IdempotencyRecord.create([{ actorId: actor.id, scope, key, requestHash: hash, responseStatus: 200, responseBody: body, expiresAt: new Date(Date.now() + 24 * 60 * 60_000) }], { session });
        await recordAppointmentEvent(appointment._id, 'rescheduled', session);
        return { status: 200, body };
      });
    } catch (error) {
      const replay = await IdempotencyRecord.findOne({ actorId: actor.id, scope, key });
      if (replay) {
        if (replay.requestHash !== hash) throw new AppError(409, 'IDEMPOTENCY_CONFLICT', 'This key was used for a different request.');
        return { status: replay.responseStatus, body: replay.responseBody as Record<string, unknown> };
      }
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
        const duplicate = error as { keyPattern?: Record<string, number> };
        if (duplicate.keyPattern?.slotId) throw new AppError(409, 'SLOT_TAKEN', 'This time is no longer available.');
        if (duplicate.keyPattern?.patientId) throw new AppError(409, 'DUPLICATE_BOOKING', 'You already have an appointment at that time.');
      }
      const transient = typeof error === 'object' && error !== null && 'hasErrorLabel' in error && typeof error.hasErrorLabel === 'function' && error.hasErrorLabel('TransientTransactionError');
      if (transient && attempt < 4) continue;
      throw error;
    }
  }
  throw new AppError(503, 'DEPENDENCY_UNAVAILABLE', 'Please retry rescheduling.');
}
