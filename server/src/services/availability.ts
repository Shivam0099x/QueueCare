import { DateTime } from 'luxon';
import { AvailabilityTemplate } from '../models/AvailabilityTemplate.js';
import { AvailabilityOverride } from '../models/AvailabilityOverride.js';
import { Appointment } from '../models/Appointment.js';
import { Clinic } from '../models/Clinic.js';
import { Doctor } from '../models/Doctor.js';
import { Slot } from '../models/Slot.js';
import { AppError } from '../utils/errors.js';
import type { AppConfig } from '../config/env.js';
import type { Principal } from '../middleware/auth.js';
import { withTransaction } from '../config/db.js';

const missing = () => new AppError(404, 'NOT_FOUND', 'Doctor not found.');
export async function editableDoctor(id: string, actor: Principal) {
  const doctor = await Doctor.findById(id);
  if (!doctor || !['doctor', 'clinic_admin'].includes(actor.role) || String(doctor.clinicId) !== actor.clinicId || actor.role === 'doctor' && actor.doctorId !== id) throw missing();
  return doctor;
}

function validIntervals(intervals: { startMinute: number; endMinute: number }[]) {
  const sorted = [...intervals].sort((a, b) => a.startMinute - b.startMinute);
  for (let i = 0; i < sorted.length; i++) {
    const value = sorted[i]!;
    if (value.startMinute < 0 || value.endMinute > 1440 || value.startMinute >= value.endMinute || i > 0 && sorted[i - 1]!.endMinute > value.startMinute) throw new AppError(409, 'ILLEGAL_TRANSITION', 'Availability intervals overlap or are invalid.');
  }
}

export function localInstant(date: string, minute: number, timezone: string) {
  const day = DateTime.fromISO(date, { zone: timezone });
  if (minute === 1440) return day.plus({ days: 1 }).startOf('day').toJSDate();
  const hour = Math.floor(minute / 60);
  const value = DateTime.fromObject({ year: day.year, month: day.month, day: day.day, hour, minute: minute % 60 }, { zone: timezone });
  if (!value.isValid || value.hour !== hour || value.minute !== minute % 60) return null;
  return value.toJSDate();
}

export async function generateSlots(doctorId: string, from: string, to: string, config: AppConfig) {
  const doctor = await Doctor.findById(doctorId);
  if (!doctor?.active) throw missing();
  const clinic = await Clinic.findById(doctor.clinicId);
  if (!clinic?.active) throw missing();
  let cursor = DateTime.fromISO(from, { zone: clinic.timezone }).startOf('day');
  const end = DateTime.fromISO(to, { zone: clinic.timezone }).startOf('day');
  const today = DateTime.now().setZone(clinic.timezone).startOf('day');
  if (!cursor.isValid || !end.isValid || cursor < today || end < cursor || end.diff(cursor, 'days').days >= config.SLOT_WINDOW_DAYS) throw new AppError(409, 'ILLEGAL_TRANSITION', 'Date range is outside the slot window.');
  let created = 0; let existing = 0; let blocked = 0;
  while (cursor <= end) {
    const date = cursor.toISODate()!;
    const override = await AvailabilityOverride.findOne({ doctorId, localDate: date });
    const templates = override ? [] : await AvailabilityTemplate.find({ doctorId, dayOfWeek: cursor.weekday % 7, active: true, effectiveFromLocalDate: { $lte: date }, $or: [{ effectiveToLocalDate: { $exists: false } }, { effectiveToLocalDate: { $gte: date } }] });
    const intervals: { startMinute: number; endMinute: number }[] = override ? override.kind === 'closed' ? [] : override.intervals.map(value => ({ startMinute: Number(value.startMinute), endMinute: Number(value.endMinute) })) : templates.map(template => ({ startMinute: template.startMinute, endMinute: template.endMinute }));
    validIntervals(intervals);
    const wanted = new Set<number>();
    for (const interval of intervals) {
      for (let minute = interval.startMinute; minute + doctor.defaultDurationMinutes <= interval.endMinute; minute += doctor.defaultDurationMinutes) {
        const startAt = localInstant(date, minute, clinic.timezone);
        const endAt = localInstant(date, minute + doctor.defaultDurationMinutes, clinic.timezone);
        if (!startAt || !endAt || endAt <= startAt || startAt <= new Date()) continue;
        wanted.add(startAt.getTime());
        try {
          const result = await Slot.updateOne({ doctorId, startAt }, { $setOnInsert: { clinicId: doctor.clinicId, doctorId, startAt, endAt, clinicLocalDate: date, status: 'available', generationKey: `${doctorId}:${date}` } }, { upsert: true });
          if (result.upsertedCount) created++; else existing++;
        } catch (error) {
          if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) existing++;
          else throw error;
        }
      }
    }
    const stale = await Slot.updateMany({ doctorId, clinicLocalDate: date, status: 'available', startAt: { $nin: [...wanted].map(value => new Date(value)) } }, { $set: { status: 'blocked' } });
    blocked += stale.modifiedCount;
    cursor = cursor.plus({ days: 1 });
  }
  return { created, existing, blocked };
}

export async function replaceTemplates(doctorId: string, actor: Principal, templates: { dayOfWeek: number; startMinute: number; endMinute: number; effectiveFromLocalDate: string; effectiveToLocalDate?: string }[]) {
  const doctor = await editableDoctor(doctorId, actor);
  for (const day of new Set(templates.map(value => value.dayOfWeek))) validIntervals(templates.filter(value => value.dayOfWeek === day));
  return withTransaction(async session => {
    const futureBooked = await Appointment.exists({ doctorId, status: 'booked', startAt: { $gt: new Date() } }).session(session);
    if (futureBooked) throw new AppError(409, 'ILLEGAL_TRANSITION', 'Existing bookings prevent schedule replacement.');
    await AvailabilityTemplate.deleteMany({ doctorId }, { session });
    const saved = await AvailabilityTemplate.insertMany(templates.map(value => ({ ...value, doctorId: doctor._id, clinicId: doctor.clinicId })), { session });
    return { templates: saved.map(value => ({ id: String(value._id), dayOfWeek: value.dayOfWeek, startMinute: value.startMinute, endMinute: value.endMinute, effectiveFromLocalDate: value.effectiveFromLocalDate, effectiveToLocalDate: value.effectiveToLocalDate })) };
  });
}

export async function replaceOverride(doctorId: string, date: string, actor: Principal, input: { kind: 'closed' | 'extra_hours'; intervals: { startMinute: number; endMinute: number }[]; reason?: string }) {
  const doctor = await editableDoctor(doctorId, actor);
  validIntervals(input.intervals);
  if (input.kind === 'closed' && input.intervals.length) throw new AppError(409, 'ILLEGAL_TRANSITION', 'Closed override must have no intervals.');
  if (await Appointment.exists({ doctorId, clinicLocalDate: date, status: 'booked' })) throw new AppError(409, 'ILLEGAL_TRANSITION', 'Existing bookings prevent this override.');
  const result = await AvailabilityOverride.findOneAndUpdate({ doctorId, localDate: date }, { $set: { clinicId: doctor.clinicId, kind: input.kind, intervals: input.intervals, reason: input.reason } }, { upsert: true, returnDocument: 'after' });
  return { override: { id: String(result!._id), doctorId, localDate: date, kind: result!.kind, intervals: result!.intervals } };
}
