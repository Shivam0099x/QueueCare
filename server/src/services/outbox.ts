import type { Server as SocketServer } from 'socket.io';
import type { Logger } from 'pino';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { OutboxEvent } from '../models/OutboxEvent.js';
import { QueueDay } from '../models/QueueDay.js';
import { QueueEntry } from '../models/QueueEntry.js';
import type { AppConfig } from '../config/env.js';
import { queueSnapshot } from './queue.js';

export async function dispatchOutbox(io: SocketServer, config: AppConfig, logger: Logger): Promise<number> {
  const events = await OutboxEvent.find({ deliveredAt: null, nextAttemptAt: { $lte: new Date() } }).sort({ createdAt: 1, version: 1 }).limit(100);
  let sent = 0;
  for (const event of events) {
    try {
      if (event.aggregate === 'queue') {
        const day = await QueueDay.findById(event.aggregateId);
        if (day && event.version === day.version) {
          const snapshot = await queueSnapshot(String(day.doctorId), day.localDate, config);
          io.to(`doctor:${day.doctorId}:queue`).to(`clinic:${day.clinicId}:reception`).emit('queue:updated', snapshot);
          for (const entry of snapshot.entries) {
            if (!entry.patientId) continue;
            io.to(`user:${entry.patientId}`).emit('queue:position', { doctorId: snapshot.doctorId, localDate: snapshot.localDate, queueVersion: snapshot.queueVersion, asOf: snapshot.asOf, appointmentId: entry.appointmentId, queueEntryId: entry.id, tokenNumber: entry.tokenNumber, status: entry.status, position: entry.position, estimate: entry.estimate });
          }
        }
        if (day && event.kind === 'call_next') {
          const entry = await QueueEntry.findById(String((event.payload as { entryId: string }).entryId));
          if (entry?.patientId) io.to(`user:${entry.patientId}`).emit('patient:called', { doctorId: String(day.doctorId), localDate: day.localDate, queueVersion: event.version, asOf: new Date().toISOString(), appointmentId: entry.appointmentId ? String(entry.appointmentId) : null, queueEntryId: String(entry._id), tokenNumber: entry.tokenNumber, message: "It's your turn. Please head to the doctor." });
        }
        if (day && event.kind === 'doctor_delay') {
          const doctor = await Doctor.findById(day.doctorId);
          if (doctor) {
            io.to(`doctor:${day.doctorId}:queue`).to(`clinic:${day.clinicId}:reception`).emit('doctor:delay', { doctorId: String(day.doctorId), localDate: day.localDate, queueVersion: day.version, delayMinutes: doctor.delayMinutes, breakUntil: doctor.breakUntil?.toISOString() ?? null });
            const entries = await QueueEntry.find({ queueDayId: day._id, status: { $in: ['waiting', 'called'] }, patientId: { $exists: true } });
            for (const entry of entries) io.to(`user:${entry.patientId}`).emit('doctor:delay', { doctorId: String(day.doctorId), localDate: day.localDate, queueVersion: day.version, message: 'Your doctor is running a little late. We have updated your wait estimate.' });
          }
        }
      } else if (event.aggregate === 'appointment') {
        const appointment = await Appointment.findById(event.aggregateId);
        if (appointment) io.to(`user:${appointment.patientId}`).emit('appointment:updated', { appointmentId: String(appointment._id), clinicId: String(appointment.clinicId), doctorId: String(appointment.doctorId), slotId: String(appointment.slotId), startAt: appointment.startAt.toISOString(), endAt: appointment.endAt.toISOString(), status: appointment.status, visitCategory: appointment.visitCategory });
      }
      event.deliveredAt = new Date(); await event.save(); sent++;
    } catch (error) {
      logger.warn({ err: error, eventKey: event.eventKey }, 'Outbox dispatch failed');
      event.attempts++;
      event.nextAttemptAt = new Date(Date.now() + Math.min(80_000, 5_000 * 2 ** Math.min(event.attempts, 4)));
      await event.save();
    }
  }
  return sent;
}

export function startOutboxDispatcher(io: SocketServer, config: AppConfig, logger: Logger) {
  let busy = false;
  const timer = setInterval(() => {
    if (busy) return;
    busy = true;
    void dispatchOutbox(io, config, logger).finally(() => { busy = false; });
  }, 500);
  return () => clearInterval(timer);
}
