import { Types, type ClientSession } from 'mongoose';
import { DateTime } from 'luxon';
import { withTransaction } from '../config/db.js';
import type { AppConfig } from '../config/env.js';
import { Appointment } from '../models/Appointment.js';
import { Clinic } from '../models/Clinic.js';
import { Doctor } from '../models/Doctor.js';
import { QueueDay } from '../models/QueueDay.js';
import { QueueEntry } from '../models/QueueEntry.js';
import { Slot } from '../models/Slot.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { clinicLocalDate } from '../utils/time.js';
import { ensureQueueDay, lockQueueDay, nextQueueToken, recordAppointmentEvent, recordQueueMutation } from './queueCore.js';
import { notifyOnce } from './notification.js';
import { baseCompare, estimateWait, orderWaiting, type QueueOrderRow } from './queueOrder.js';

type Actor = { id: string; role: 'patient' | 'receptionist' | 'doctor' | 'clinic_admin'; clinicId?: string; doctorId?: string };
type Entry = InstanceType<typeof QueueEntry>;
const objectId = (id: string) => new Types.ObjectId(id);
const illegal = (message = 'Queue action is not allowed.') => new AppError(409, 'ILLEGAL_TRANSITION', message);
const snapshotState = (entry: Entry) => ({ status: entry.status, priority: entry.priority, tokenNumber: entry.tokenNumber, manualRank: entry.manualRank ?? null });

export async function authorizeDoctor(actor: Actor, doctorId: string, staffOnly = true) {
  const doctor = await Doctor.findById(doctorId);
  if (!doctor) throw new AppError(404, 'NOT_FOUND', 'Doctor not found.');
  if (actor.role === 'doctor' && actor.doctorId !== doctorId) throw new AppError(404, 'NOT_FOUND', 'Doctor not found.');
  if (actor.role !== 'doctor' && (actor.role === 'patient' && staffOnly || actor.clinicId !== String(doctor.clinicId))) throw new AppError(404, 'NOT_FOUND', 'Doctor not found.');
  return doctor;
}

async function rowsForDay(dayId: Types.ObjectId, grace: number, session?: ClientSession) {
  const entries = await QueueEntry.find({ queueDayId: dayId }).session(session ?? null);
  const appointmentIds = entries.filter(entry => entry.appointmentId).map(entry => entry.appointmentId!);
  const appointments = await Appointment.find({ _id: { $in: appointmentIds } }).select('_id startAt').session(session ?? null);
  const starts = new Map(appointments.map(appointment => [String(appointment._id), appointment.startAt]));
  const rows = entries.map(entry => ({
    entry,
    id: String(entry._id), tokenNumber: entry.tokenNumber, priority: entry.priority,
    type: entry.type as 'scheduled' | 'walk_in', checkedInAt: entry.checkedInAt,
    scheduledStartAt: entry.appointmentId ? starts.get(String(entry.appointmentId)) : undefined,
    lateNoticeMinutes: entry.lateNoticeMinutes, skipUntil: entry.skipUntil, manualRank: entry.manualRank
  }));
  return { rows, waiting: orderWaiting(rows.filter(row => row.entry.status === 'waiting'), grace) };
}

async function normalizeRanks(dayId: Types.ObjectId, newcomerId: string, priority: boolean, grace: number, session: ClientSession) {
  const { waiting } = await rowsForDay(dayId, grace, session);
  const band = waiting.filter(row => row.priority === priority);
  if (!band.some(row => row.manualRank != null)) return;
  const newcomer = band.find(row => row.id === newcomerId);
  if (!newcomer) return;
  const existing = band.filter(row => row.id !== newcomerId);
  let index = existing.findIndex(row => baseCompare(newcomer, row, grace) < 0);
  if (index < 0) index = existing.length;
  existing.splice(index, 0, newcomer);
  await Promise.all(existing.map((row, position) => QueueEntry.updateOne({ _id: row.entry._id }, { $set: { manualRank: position + 1 } }, { session })));
}

export async function queueSnapshot(doctorId: string, localDate: string, config: AppConfig, staff = true) {
  const day = await QueueDay.findOne({ doctorId, localDate });
  const asOf = new Date();
  if (!day) return { queueVersion: 0, doctorId, localDate, orderPolicy: 'priority_effective_time_v1', entries: [], current: null, asOf: asOf.toISOString() };
  const doctor = await Doctor.findById(doctorId);
  if (!doctor) throw new AppError(404, 'NOT_FOUND', 'Doctor not found.');
  const { rows, waiting } = await rowsForDay(day._id, config.LATE_GRACE_MINUTES);
  const completed = rows.filter(row => row.entry.status === 'done' && row.entry.actualDurationMinutes != null).sort((a, b) => (b.entry.completedAt?.getTime() ?? 0) - (a.entry.completedAt?.getTime() ?? 0)).slice(0, 10);
  const average = completed.length ? Math.round(completed.reduce((sum, row) => sum + (row.entry.actualDurationMinutes ?? 0), 0) / completed.length) : doctor.defaultDurationMinutes;
  const consulting = rows.find(row => row.entry.status === 'in_consultation');
  const called = rows.find(row => row.entry.status === 'called');
  const remaining = consulting ? Math.max(0, average - (asOf.getTime() - (consulting.entry.startedAt?.getTime() ?? asOf.getTime())) / 60_000) : 0;
  const breakMinutes = doctor.breakUntil ? Math.max(0, (doctor.breakUntil.getTime() - asOf.getTime()) / 60_000) : 0;
  const users = staff ? await User.find({ _id: { $in: rows.map(row => row.entry.patientId).filter(Boolean) } }).select('name phone') : [];
  const userNames = new Map(users.map(user => [String(user._id), { name: user.name, phone: user.phone }]));
  const ordered = [...waiting, ...rows.filter(row => row.entry.status !== 'waiting').sort((a, b) => a.tokenNumber - b.tokenNumber)];
  const entries = ordered.map(row => {
    const positionIndex = waiting.findIndex(item => item.id === row.id);
    const person = row.entry.patientId ? userNames.get(String(row.entry.patientId)) : undefined;
    return {
      id: row.id, tokenNumber: row.tokenNumber, type: row.type, status: row.entry.status, priority: row.priority,
      position: positionIndex < 0 ? null : positionIndex + 1,
      estimate: positionIndex < 0 ? null : estimateWait(positionIndex + 1, average, remaining, Boolean(called), doctor.delayMinutes, breakMinutes, asOf),
      patientId: row.entry.patientId ? String(row.entry.patientId) : null,
      appointmentId: row.entry.appointmentId ? String(row.entry.appointmentId) : null,
      ...(staff ? { displayName: person?.name ?? row.entry.walkInName ?? 'Walk-in', phone: person?.phone ?? row.entry.walkInPhone ?? null } : {})
    };
  });
  return { queueVersion: day.version, doctorId, localDate, orderPolicy: 'priority_effective_time_v1', entries, current: consulting?.id ?? called?.id ?? null, asOf: asOf.toISOString() };
}

export async function patientQueueSnapshot(patientId: string, appointmentId: string, config: AppConfig) {
  const appointment = await Appointment.findOne({ _id: appointmentId, patientId });
  if (!appointment) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  const snapshot = await queueSnapshot(String(appointment.doctorId), appointment.clinicLocalDate, config, false);
  const own = snapshot.entries.find(entry => entry.appointmentId === appointmentId);
  return { queueVersion: snapshot.queueVersion, doctorId: String(appointment.doctorId), localDate: appointment.clinicLocalDate, tokenNumber: own?.tokenNumber ?? null, status: own?.status ?? appointment.status, position: own?.position ?? null, estimate: own?.estimate ?? null };
}

export async function checkIn(appointmentId: string, actor: Actor, config: AppConfig) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment || actor.role === 'patient' && String(appointment.patientId) !== actor.id || actor.role !== 'patient' && actor.clinicId !== String(appointment.clinicId)) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  const day = await ensureQueueDay(appointment.clinicId, appointment.doctorId, appointment.clinicLocalDate);
  if (!day) throw new Error('Queue day missing');
  return withTransaction(async session => {
    const locked = await lockQueueDay(day._id, session);
    if (!locked) throw illegal('Queue is closed.');
    const current = await Appointment.findById(appointmentId).session(session);
    if (!current) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
    if (current.status === 'checked_in' && current.queueEntryId) {
      const existing = await QueueEntry.findById(current.queueEntryId).session(session);
      if (existing) return { queueEntry: { id: String(existing._id), tokenNumber: existing.tokenNumber, status: existing.status }, queueVersion: locked.version };
    }
    if (current.status !== 'booked') throw illegal();
    const now = new Date();
    if (actor.role === 'patient' && (now.getTime() < current.startAt.getTime() - 60 * 60_000 || now.getTime() > current.startAt.getTime() + config.NO_SHOW_GRACE_MINUTES * 60_000)) throw illegal('Check-in window is closed.');
    const tokenNumber = await nextQueueToken(day._id, session);
    const [entry] = await QueueEntry.create([{ queueDayId: day._id, clinicId: current.clinicId, doctorId: current.doctorId, localDate: current.clinicLocalDate, tokenNumber, type: 'scheduled', status: 'waiting', appointmentId: current._id, patientId: current.patientId, checkedInAt: now, priority: false, lateNoticeMinutes: current.lateNoticeMinutes, lateNoticeAt: current.lateNoticeAt }], { session });
    if (!entry) throw new Error('Queue insert failed');
    current.status = 'checked_in'; current.checkedInAt = now; current.queueEntryId = entry._id;
    await current.save({ session });
    await recordAppointmentEvent(current._id, 'checked_in', session);
    await normalizeRanks(day._id, String(entry._id), false, config.LATE_GRACE_MINUTES, session);
    const queueVersion = await recordQueueMutation(day._id, entry._id, objectId(actor.id), 'check_in', {}, snapshotState(entry), session);
    return { queueEntry: { id: String(entry._id), tokenNumber, status: 'waiting' }, queueVersion };
  });
}

export async function addWalkIn(clinicId: string, doctorId: string, input: { name: string; phone?: string; patientId?: string; priority?: boolean }, actor: Actor, config: AppConfig) {
  if (!['receptionist', 'clinic_admin'].includes(actor.role) || actor.clinicId !== clinicId) throw new AppError(403, 'FORBIDDEN', 'This action is not allowed.');
  const doctor = await authorizeDoctor(actor, doctorId);
  if (String(doctor.clinicId) !== clinicId) throw new AppError(404, 'NOT_FOUND', 'Doctor not found.');
  const clinic = await Clinic.findById(clinicId);
  if (!clinic) throw new AppError(404, 'NOT_FOUND', 'Clinic not found.');
  const localDate = clinicLocalDate(new Date(), clinic.timezone);
  const day = await ensureQueueDay(doctor.clinicId, doctor._id, localDate);
  if (!day) throw new Error('Queue day missing');
  return withTransaction(async session => {
    const locked = await lockQueueDay(day._id, session);
    if (!locked) throw illegal('Queue is closed.');
    if (input.patientId) {
      const patient = await User.findOne({ _id: input.patientId, role: 'patient', active: true }).session(session);
      if (!patient) throw new AppError(404, 'NOT_FOUND', 'Patient not found.');
      if (await QueueEntry.exists({ queueDayId: day._id, patientId: patient._id, status: { $in: ['waiting', 'called', 'in_consultation'] } }).session(session)) throw new AppError(409, 'DUPLICATE_BOOKING', 'Patient is already in this queue.');
    }
    const tokenNumber = await nextQueueToken(day._id, session);
    const [entry] = await QueueEntry.create([{ queueDayId: day._id, clinicId: doctor.clinicId, doctorId: doctor._id, localDate, tokenNumber, type: 'walk_in', status: 'waiting', patientId: input.patientId ? objectId(input.patientId) : undefined, walkInName: input.name, walkInPhone: input.phone, checkedInAt: new Date(), priority: input.priority ?? false }], { session });
    if (!entry) throw new Error('Queue insert failed');
    await normalizeRanks(day._id, String(entry._id), entry.priority, config.LATE_GRACE_MINUTES, session);
    const queueVersion = await recordQueueMutation(day._id, entry._id, objectId(actor.id), 'walk_in', {}, snapshotState(entry), session);
    return { queueEntry: { id: String(entry._id), tokenNumber, status: 'waiting', type: 'walk_in' }, queueVersion };
  });
}

async function entryAndDay(entryId: string, actor: Actor, allowedRoles: Actor['role'][]) {
  const entry = await QueueEntry.findById(entryId);
  if (!entry || !allowedRoles.includes(actor.role) || actor.clinicId !== String(entry.clinicId) || actor.role === 'doctor' && actor.doctorId !== String(entry.doctorId)) throw new AppError(404, 'NOT_FOUND', 'Queue entry not found.');
  return entry;
}

export async function callNext(doctorId: string, expectedVersion: number, actor: Actor, config: AppConfig) {
  if (!['doctor', 'receptionist'].includes(actor.role)) throw new AppError(403, 'FORBIDDEN', 'This action is not allowed.');
  const doctor = await authorizeDoctor(actor, doctorId);
  const clinic = await Clinic.findById(doctor.clinicId);
  if (!clinic) throw new AppError(404, 'NOT_FOUND', 'Clinic not found.');
  const localDate = clinicLocalDate(new Date(), clinic.timezone);
  const day = await QueueDay.findOne({ doctorId, localDate });
  if (!day) throw illegal('Queue is empty.');
  return withTransaction(async session => {
    const locked = await lockQueueDay(day._id, session);
    if (!locked) throw illegal('Queue is closed.');
    if (locked.version !== expectedVersion) throw new AppError(409, 'QUEUE_CHANGED', 'Queue has changed. Refresh and retry.');
    const { rows, waiting } = await rowsForDay(day._id, config.LATE_GRACE_MINUTES, session);
    if (rows.some(row => ['called', 'in_consultation'].includes(row.entry.status))) throw illegal('Doctor is already with a patient.');
    const first = waiting[0]?.entry;
    if (!first) throw illegal('Queue is empty.');
    const before = snapshotState(first);
    first.status = 'called'; first.calledAt = new Date(); await first.save({ session });
    const queueVersion = await recordQueueMutation(day._id, first._id, objectId(actor.id), 'call_next', before, snapshotState(first), session);
    return { queueEntry: { id: String(first._id), tokenNumber: first.tokenNumber, status: first.status }, queueVersion };
  });
}

export async function startConsultation(entryId: string, actor: Actor) {
  const entry = await entryAndDay(entryId, actor, ['doctor']);
  return withTransaction(async session => {
    const locked = await lockQueueDay(entry.queueDayId, session);
    if (!locked) throw illegal('Queue is closed.');
    const current = await QueueEntry.findById(entryId).session(session);
    if (!current || current.status !== 'called') throw illegal();
    const before = snapshotState(current);
    current.status = 'in_consultation'; current.startedAt = new Date(); await current.save({ session });
    if (current.appointmentId) {
      const changed = await Appointment.updateOne({ _id: current.appointmentId, status: 'checked_in' }, { $set: { status: 'in_consultation', startedAt: current.startedAt } }, { session });
      if (!changed.modifiedCount) throw illegal('Appointment state changed.');
      await recordAppointmentEvent(current.appointmentId, 'in_consultation', session);
    }
    const queueVersion = await recordQueueMutation(entry.queueDayId, current._id, objectId(actor.id), 'start', before, snapshotState(current), session);
    return { queueEntry: { id: entryId, status: current.status, startedAt: current.startedAt?.toISOString() }, queueVersion };
  });
}

export async function completeConsultation(entryId: string, actor: Actor) {
  const entry = await entryAndDay(entryId, actor, ['doctor']);
  return withTransaction(async session => {
    const locked = await lockQueueDay(entry.queueDayId, session);
    if (!locked) throw illegal('Queue is closed.');
    const current = await QueueEntry.findById(entryId).session(session);
    if (!current || current.status !== 'in_consultation') throw illegal();
    const before = snapshotState(current);
    const now = new Date(); current.status = 'done'; current.completedAt = now;
    current.actualDurationMinutes = Math.max(1, Math.ceil((now.getTime() - (current.startedAt?.getTime() ?? now.getTime())) / 60_000));
    await current.save({ session });
    if (current.appointmentId) {
      const changed = await Appointment.updateOne({ _id: current.appointmentId, status: 'in_consultation' }, { $set: { status: 'completed', completedAt: now } }, { session });
      if (!changed.modifiedCount) throw illegal('Appointment state changed.');
      await recordAppointmentEvent(current.appointmentId, 'completed', session);
      const appointment = await Appointment.findById(current.appointmentId).session(session);
      if (appointment) await notifyOnce({ userId: appointment.patientId, clinicId: appointment.clinicId, appointmentId: appointment._id, kind: 'post_visit', dedupeKey: `post_visit:${appointment._id}` }, session);
    }
    const queueVersion = await recordQueueMutation(entry.queueDayId, current._id, objectId(actor.id), 'complete', before, snapshotState(current), session);
    return { queueEntry: { id: entryId, status: current.status, actualDurationMinutes: current.actualDurationMinutes }, queueVersion };
  });
}

export async function updateQueueEntry(entryId: string, action: 'priority' | 'skip' | 'reorder' | 'no_show' | 'cancel', input: { priority?: boolean; minutes?: number; position?: number; expectedVersion?: number; reason: string }, actor: Actor, config: AppConfig) {
  const roles: Actor['role'][] = action === 'cancel' ? ['receptionist', 'clinic_admin'] : ['receptionist', 'doctor'];
  const entry = await entryAndDay(entryId, actor, roles);
  return withTransaction(async session => {
    const locked = await lockQueueDay(entry.queueDayId, session);
    if (!locked) throw illegal('Queue is closed.');
    const current = await QueueEntry.findById(entryId).session(session);
    if (!current) throw new AppError(404, 'NOT_FOUND', 'Queue entry not found.');
    const before = snapshotState(current);
    if (action === 'priority') {
      if (current.status !== 'waiting') throw illegal();
      current.priority = Boolean(input.priority); current.manualRank = undefined; await current.save({ session });
    } else if (action === 'skip') {
      if (!['waiting', 'called'].includes(current.status)) throw illegal();
      current.status = 'skipped'; current.skipUntil = new Date(Date.now() + (input.minutes ?? 1) * 60_000); current.manualRank = undefined; await current.save({ session });
    } else if (action === 'reorder') {
      if (locked.version !== input.expectedVersion) throw new AppError(409, 'QUEUE_CHANGED', 'Queue has changed. Refresh and retry.');
      if (current.status !== 'waiting') throw illegal();
      const { waiting } = await rowsForDay(entry.queueDayId, config.LATE_GRACE_MINUTES, session);
      const band = waiting.filter(row => row.priority === current.priority && row.id !== entryId);
      const position = input.position ?? 1;
      if (position < 1 || position > band.length + 1) throw illegal('Position is outside this priority band.');
      band.splice(position - 1, 0, waiting.find(row => row.id === entryId)!);
      await Promise.all(band.map((row, index) => QueueEntry.updateOne({ _id: row.entry._id }, { $set: { manualRank: index + 1 } }, { session })));
    } else {
      if (!['waiting', 'called', 'skipped'].includes(current.status)) throw illegal();
      const now = new Date(); current.status = action === 'no_show' ? 'no_show' : 'cancelled';
      if (action === 'no_show') current.noShowAt = now; else current.cancelledAt = now;
      await current.save({ session });
      if (current.appointmentId) {
        const changed = await Appointment.updateOne({ _id: current.appointmentId, status: 'checked_in' }, { $set: action === 'no_show' ? { status: 'no_show', noShowAt: now } : { status: 'cancelled', cancelledAt: now } }, { session });
        if (!changed.modifiedCount) throw illegal('Appointment state changed.');
        await recordAppointmentEvent(current.appointmentId, action === 'no_show' ? 'no_show' : 'cancelled', session);
        if (action === 'cancel') {
          const appointment = await Appointment.findById(current.appointmentId).session(session);
          await Slot.updateOne({ appointmentId: current.appointmentId }, { $set: { status: appointment && appointment.startAt > now ? 'available' : 'blocked' }, $unset: { appointmentId: 1 } }, { session });
        }
      }
    }
    const queueVersion = await recordQueueMutation(entry.queueDayId, current._id, objectId(actor.id), action, before, snapshotState(current), session, input.reason);
    return { queueEntry: { id: entryId, status: current.status, priority: current.priority, skipUntil: current.skipUntil?.toISOString() }, queueVersion };
  });
}

export async function setDoctorStatus(doctorId: string, actor: Actor, input: { delayMinutes?: number; breakUntil?: string | null }) {
  if (!['doctor', 'clinic_admin'].includes(actor.role)) throw new AppError(403, 'FORBIDDEN', 'This action is not allowed.');
  const doctor = await authorizeDoctor(actor, doctorId);
  const clinic = await Clinic.findById(doctor.clinicId);
  if (!clinic) throw new AppError(404, 'NOT_FOUND', 'Clinic not found.');
  const localDate = clinicLocalDate(new Date(), clinic.timezone);
  const day = await ensureQueueDay(doctor.clinicId, doctor._id, localDate);
  if (!day) throw new Error('Queue day missing');
  return withTransaction(async session => {
    const locked = await lockQueueDay(day._id, session);
    if (!locked) throw illegal('Queue is closed.');
    const currentDoctor = await Doctor.findById(doctorId).session(session);
    if (!currentDoctor) throw new AppError(404, 'NOT_FOUND', 'Doctor not found.');
    const before = { delayMinutes: currentDoctor.delayMinutes, breakUntil: currentDoctor.breakUntil?.toISOString() ?? null };
    if (input.delayMinutes !== undefined) currentDoctor.delayMinutes = input.delayMinutes;
    if (input.breakUntil !== undefined) currentDoctor.breakUntil = input.breakUntil ? new Date(input.breakUntil) : undefined;
    if (currentDoctor.breakUntil && currentDoctor.breakUntil <= new Date()) throw illegal('Break must end in the future.');
    await currentDoctor.save({ session });
    const queueVersion = await recordQueueMutation(day._id, undefined, objectId(actor.id), 'doctor_delay', before, { delayMinutes: currentDoctor.delayMinutes, breakUntil: currentDoctor.breakUntil?.toISOString() ?? null }, session);
    const waiting = await QueueEntry.find({ queueDayId: day._id, status: { $in: ['waiting', 'called'] }, patientId: { $exists: true } }).session(session);
    for (const entry of waiting) await notifyOnce({ userId: entry.patientId!, clinicId: doctor.clinicId, appointmentId: entry.appointmentId, kind: 'doctor_delay', dedupeKey: `doctor_delay:${day._id}:${queueVersion}:${entry.patientId}` }, session);
    return { doctorId, delayMinutes: currentDoctor.delayMinutes, breakUntil: currentDoctor.breakUntil?.toISOString() ?? null, queueVersion };
  });
}

export async function returnSkippedDue(config: AppConfig) {
  const due = await QueueEntry.find({ status: 'skipped', skipUntil: { $lte: new Date() } }).limit(100);
  let count = 0;
  for (const entry of due) {
    await withTransaction(async session => {
      const day = await lockQueueDay(entry.queueDayId, session);
      if (!day) return;
      const current = await QueueEntry.findOne({ _id: entry._id, status: 'skipped' }).session(session);
      if (!current) return;
      const before = snapshotState(current); current.status = 'waiting'; await current.save({ session });
      await normalizeRanks(day._id, String(current._id), current.priority, config.LATE_GRACE_MINUTES, session);
      await recordQueueMutation(day._id, current._id, undefined, 'skip_return', before, snapshotState(current), session);
      count++;
    });
  }
  return count;
}

export async function clinicToday(clinicId: string) {
  const clinic = await Clinic.findById(clinicId);
  if (!clinic) throw new AppError(404, 'NOT_FOUND', 'Clinic not found.');
  return DateTime.now().setZone(clinic.timezone).toISODate()!;
}
