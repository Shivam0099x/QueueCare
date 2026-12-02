import type { ClientSession, Types } from 'mongoose';
import { randomUUID } from 'node:crypto';
import { QueueDay } from '../models/QueueDay.js';
import { QueueAudit } from '../models/QueueAudit.js';
import { OutboxEvent } from '../models/OutboxEvent.js';

export async function ensureQueueDay(clinicId: Types.ObjectId, doctorId: Types.ObjectId, localDate: string) {
  try {
    return await QueueDay.findOneAndUpdate({ doctorId, localDate }, { $setOnInsert: { clinicId, doctorId, localDate, nextToken: 0, version: 0, mutationNonce: 0 } }, { upsert: true, returnDocument: 'after' });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) return QueueDay.findOne({ doctorId, localDate });
    throw error;
  }
}

export async function lockQueueDay(queueDayId: Types.ObjectId, session: ClientSession) {
  const day = await QueueDay.findOneAndUpdate({ _id: queueDayId, closedAt: null }, { $inc: { mutationNonce: 1 } }, { session, returnDocument: 'after' });
  return day;
}

export async function nextQueueToken(queueDayId: Types.ObjectId, session: ClientSession): Promise<number> {
  const day = await QueueDay.findByIdAndUpdate(queueDayId, { $inc: { nextToken: 1 } }, { session, returnDocument: 'after' });
  if (!day) throw new Error('Queue day missing');
  return day.nextToken;
}

export async function recordQueueMutation(queueDayId: Types.ObjectId, entryId: Types.ObjectId | undefined, actorId: Types.ObjectId | undefined, action: string, before: Record<string, unknown>, after: Record<string, unknown>, session: ClientSession, reason?: string) {
  const day = await QueueDay.findByIdAndUpdate(queueDayId, { $inc: { version: 1 } }, { session, returnDocument: 'after' });
  if (!day) throw new Error('Queue day missing');
  const at = new Date();
  await QueueAudit.create([{ queueDayId, queueVersion: day.version, entryId, actorId, action, reason, before, after, at }], { session });
  await OutboxEvent.create([{ eventKey: `queue:${queueDayId}:${day.version}`, aggregate: 'queue', aggregateId: queueDayId, version: day.version, kind: action, payload: { queueDayId: String(queueDayId), entryId: entryId ? String(entryId) : null, actorId: actorId ? String(actorId) : null }, nextAttemptAt: at }], { session });
  return day.version;
}

export async function recordAppointmentEvent(appointmentId: Types.ObjectId, kind: string, session: ClientSession) {
  await OutboxEvent.create([{ eventKey: `appointment:${appointmentId}:${kind}:${randomUUID()}`, aggregate: 'appointment', aggregateId: appointmentId, kind, payload: { appointmentId: String(appointmentId) }, nextAttemptAt: new Date() }], { session });
}
