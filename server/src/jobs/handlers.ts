import { DateTime } from 'luxon';
import type { AppConfig } from '../config/env.js';
import { Appointment } from '../models/Appointment.js';
import { Clinic } from '../models/Clinic.js';
import { Doctor } from '../models/Doctor.js';
import { QueueDay } from '../models/QueueDay.js';
import { QueueEntry } from '../models/QueueEntry.js';
import { Slot } from '../models/Slot.js';
import { User } from '../models/User.js';
import { OutboxEvent } from '../models/OutboxEvent.js';
import { withTransaction } from '../config/db.js';
import { lockQueueDay, recordAppointmentEvent, recordQueueMutation } from '../services/queueCore.js';
import { generateSlots } from '../services/availability.js';
import { notifyOnce } from '../services/notification.js';
import { returnSkippedDue } from '../services/queue.js';

export type JobKind = 'slotGeneration' | 'reminder' | 'leaveNow' | 'staleCleanup' | 'skipReturn' | 'queueHousekeeping' | 'outboxDispatch';
export async function runJob(kind: JobKind, config: AppConfig): Promise<void> {
  const now = new Date();
  if (kind === 'slotGeneration') {
    const doctors = await Doctor.find({ active: true });
    for (const doctor of doctors) {
      const clinic = await Clinic.findById(doctor.clinicId);
      if (!clinic?.active) continue;
      const date = DateTime.now().setZone(clinic.timezone).toISODate()!;
      const to = DateTime.fromISO(date).plus({ days: config.SLOT_WINDOW_DAYS - 1 }).toISODate()!;
      await generateSlots(String(doctor._id), date, to, config);
    }
  } else if (kind === 'reminder') {
    const future = await Appointment.find({ status: 'booked', startAt: { $gt: now, $lte: new Date(now.getTime() + 24 * 60 * 60_000) } }).limit(500);
    for (const appointment of future) {
      const remaining = appointment.startAt.getTime() - now.getTime();
      await notifyOnce({ userId: appointment.patientId, clinicId: appointment.clinicId, appointmentId: appointment._id, kind: 'reminder_24h', dedupeKey: `reminder:${appointment._id}:${appointment.startAt.toISOString()}:24h` });
      if (remaining <= 60 * 60_000) await notifyOnce({ userId: appointment.patientId, clinicId: appointment.clinicId, appointmentId: appointment._id, kind: 'reminder_1h', dedupeKey: `reminder:${appointment._id}:${appointment.startAt.toISOString()}:1h` });
    }
  } else if (kind === 'leaveNow') {
    const upcoming = await Appointment.find({ status: 'booked', startAt: { $gt: now, $lte: new Date(now.getTime() + 3 * 60 * 60_000) } }).limit(500);
    for (const appointment of upcoming) {
      const [user, doctor] = await Promise.all([User.findById(appointment.patientId), Doctor.findById(appointment.doctorId)]);
      const travel = user?.travelMinutes ?? config.DEFAULT_TRAVEL_MINUTES;
      const projected = appointment.startAt.getTime() + (doctor?.delayMinutes ?? 0) * 60_000 + Math.max(0, (doctor?.breakUntil?.getTime() ?? now.getTime()) - now.getTime());
      if (projected - now.getTime() <= travel * 60_000) await notifyOnce({ userId: appointment.patientId, clinicId: appointment.clinicId, appointmentId: appointment._id, kind: 'leave_now', dedupeKey: `leave:${appointment._id}` });
    }
  } else if (kind === 'staleCleanup') {
    await Slot.updateMany({ status: 'held', holdExpiresAt: { $lte: now } }, { $set: { status: 'available' }, $unset: { holdExpiresAt: 1 } });
    const expired = await Appointment.find({ status: 'booked', startAt: { $lte: new Date(now.getTime() - config.NO_SHOW_GRACE_MINUTES * 60_000) } }).limit(500);
    for (const appointment of expired) await withTransaction(async session => {
      const result = await Appointment.updateOne({ _id: appointment._id, status: 'booked' }, { $set: { status: 'no_show', noShowAt: now } }, { session });
      if (result.modifiedCount) await recordAppointmentEvent(appointment._id, 'no_show', session);
    });
  } else if (kind === 'skipReturn') {
    await returnSkippedDue(config);
  } else if (kind === 'queueHousekeeping') {
    const days = await QueueDay.find({ closedAt: null }).limit(500);
    for (const day of days) {
      const clinic = await Clinic.findById(day.clinicId);
      if (!clinic || day.localDate >= DateTime.now().setZone(clinic.timezone).toISODate()!) continue;
      await withTransaction(async session => {
        const locked = await lockQueueDay(day._id, session);
        if (!locked) return;
        const entries = await QueueEntry.find({ queueDayId: day._id, status: { $in: ['waiting', 'called'] } }).session(session);
        for (const entry of entries) {
          const before = { status: entry.status, tokenNumber: entry.tokenNumber };
          entry.status = 'no_show'; entry.noShowAt = now; await entry.save({ session });
          if (entry.appointmentId) {
            await Appointment.updateOne({ _id: entry.appointmentId, status: 'checked_in' }, { $set: { status: 'no_show', noShowAt: now } }, { session });
            await recordAppointmentEvent(entry.appointmentId, 'no_show', session);
          }
          await recordQueueMutation(day._id, entry._id, undefined, 'queue_housekeeping', before, { status: 'no_show', tokenNumber: entry.tokenNumber }, session);
        }
        await QueueDay.updateOne({ _id: day._id, closedAt: null }, { $set: { closedAt: now } }, { session });
      });
    }
  }
}
