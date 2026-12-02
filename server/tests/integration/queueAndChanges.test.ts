import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { io as clientIo, type Socket } from 'socket.io-client';
import { createApp } from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { createSocketServer } from '../../src/sockets/server.js';
import { dispatchOutbox } from '../../src/services/outbox.js';
import { seedMinimal } from '../../src/seed/minimal.js';
import { Slot } from '../../src/models/Slot.js';
import { Appointment } from '../../src/models/Appointment.js';
import { QueueEntry } from '../../src/models/QueueEntry.js';
import { User } from '../../src/models/User.js';
import { clinicLocalDate } from '../../src/utils/time.js';
import { createLogger } from '../../src/utils/logger.js';
import { testConfig } from '../helpers/config.js';

const config = testConfig();
const logger = createLogger(config);
const app = createApp(config, { mongo: async () => true, redis: async () => 'unused', schedulerMode: () => 'in_process' }, logger);
const key = () => randomUUID();
beforeAll(async () => { const url = new URL(process.env.TEST_MONGO_URI ?? config.MONGO_DB_ATLAS); url.pathname = `/queuecare_queue_test_${key().replaceAll('-', '')}`; await connectDatabase(url.toString()); });
afterAll(async () => { if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase(); await disconnectDatabase(); });

async function login(contact: string, password: string) {
  const response = await request(app).post('/api/v1/auth/login').send({ contact, password });
  expect(response.status).toBe(200);
  return response.body.accessToken as string;
}
async function todaySeed() {
  const seed = await seedMinimal();
  const startAt = new Date(Date.now() + 10 * 60_000);
  seed.slot.startAt = startAt;
  seed.slot.endAt = new Date(startAt.getTime() + 15 * 60_000);
  seed.slot.clinicLocalDate = clinicLocalDate(startAt, seed.clinic.timezone);
  await seed.slot.save();
  const patientToken = await login(seed.patients[0]!.email!, seed.password);
  const doctorToken = await login(seed.doctorUser.email!, seed.password);
  const reception = await User.create({ role: 'receptionist', clinicId: seed.clinic._id, name: 'Reception', email: `reception-${key()}@example.test`, passwordHash: seed.doctorUser.passwordHash });
  const receptionToken = await login(reception.email!, seed.password);
  return { ...seed, patientToken, doctorToken, receptionToken };
}
async function book(slotId: string, token: string) {
  const response = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${token}`).set('Idempotency-Key', key()).send({ slotId });
  expect(response.status).toBe(201);
  return response.body.appointment.id as string;
}

describe('appointment changes and queue', () => {
  it('reschedules atomically and leaves the original intact when target is taken', async () => {
    const seed = await seedMinimal();
    const patient = await login(seed.patients[0]!.email!, seed.password);
    const other = await login(seed.patients[1]!.email!, seed.password);
    const appointmentId = await book(seed.slot.id, patient);
    const target = await Slot.create({ clinicId: seed.clinic._id, doctorId: seed.doctor._id, startAt: new Date(seed.slot.endAt.getTime() + 60_000), endAt: new Date(seed.slot.endAt.getTime() + 16 * 60_000), clinicLocalDate: seed.slot.clinicLocalDate, status: 'available', generationKey: key() });
    await book(target.id, other);
    const taken = await request(app).post(`/api/v1/appointments/${appointmentId}/reschedule`).set('Authorization', `Bearer ${patient}`).set('Idempotency-Key', key()).send({ newSlotId: target.id });
    expect(taken.status).toBe(409);
    expect(taken.body.error.code).toBe('SLOT_TAKEN');
    expect(String((await Appointment.findById(appointmentId))?.slotId)).toBe(seed.slot.id);
    const free = await Slot.create({ clinicId: seed.clinic._id, doctorId: seed.doctor._id, startAt: new Date(target.endAt.getTime() + 60_000), endAt: new Date(target.endAt.getTime() + 16 * 60_000), clinicLocalDate: seed.slot.clinicLocalDate, status: 'available', generationKey: key() });
    const changed = await request(app).post(`/api/v1/appointments/${appointmentId}/reschedule`).set('Authorization', `Bearer ${patient}`).set('Idempotency-Key', key()).send({ newSlotId: free.id });
    expect(changed.status).toBe(200);
    expect(changed.body.appointment.slotId).toBe(free.id);
    expect(changed.body.appointment.rescheduleHistory).toHaveLength(1);
    expect((await Slot.findById(seed.slot._id))?.status).toBe('available');
  });

  it('cancels a checked-in patient and removes the queue entry in one commit', async () => {
    const seed = await todaySeed();
    const appointmentId = await book(seed.slot.id, seed.patientToken);
    const checked = await request(app).post(`/api/v1/appointments/${appointmentId}/check-in`).set('Authorization', `Bearer ${seed.patientToken}`).send({});
    expect(checked.status).toBe(200);
    const selfCancel = await request(app).post(`/api/v1/appointments/${appointmentId}/cancel`).set('Authorization', `Bearer ${seed.patientToken}`).send({});
    expect(selfCancel.status).toBe(403);
    expect(selfCancel.body.error.code).toBe('CUTOFF_PASSED');
    const cancelled = await request(app).post(`/api/v1/appointments/${appointmentId}/cancel`).set('Authorization', `Bearer ${seed.receptionToken}`).send({ reason: 'Patient requested cancellation at desk' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.queueVersion).toBeGreaterThan(checked.body.queueVersion);
    expect((await QueueEntry.findById(checked.body.queueEntry.id))?.status).toBe('cancelled');
    expect((await Slot.findById(seed.slot._id))?.status).toBe('available');
    const again = await request(app).post(`/api/v1/appointments/${appointmentId}/cancel`).set('Authorization', `Bearer ${seed.receptionToken}`).send({ reason: 'Repeat request' });
    expect(again.status).toBe(200);
  });

  it('orders a scheduled patient and walk-in and calls only one next patient', async () => {
    const seed = await todaySeed();
    const appointmentId = await book(seed.slot.id, seed.patientToken);
    const checked = await request(app).post(`/api/v1/appointments/${appointmentId}/check-in`).set('Authorization', `Bearer ${seed.patientToken}`).send({});
    expect(checked.status).toBe(200);
    const walkIn = await request(app).post(`/api/v1/clinics/${seed.clinic.id}/walk-ins`).set('Authorization', `Bearer ${seed.receptionToken}`).send({ doctorId: seed.doctor.id, name: 'Walk In' });
    expect(walkIn.status).toBe(201);
    const snapshot = await request(app).get(`/api/v1/doctors/${seed.doctor.id}/queue`).set('Authorization', `Bearer ${seed.doctorToken}`);
    expect(snapshot.status).toBe(200);
    expect(snapshot.body.entries[0].id).toBe(walkIn.body.queueEntry.id);
    expect(snapshot.body.entries[1].id).toBe(checked.body.queueEntry.id);
    const calls = await Promise.all([0, 1].map(() => request(app).post(`/api/v1/doctors/${seed.doctor.id}/call-next`).set('Authorization', `Bearer ${seed.doctorToken}`).send({ expectedVersion: snapshot.body.queueVersion })));
    expect(calls.filter(result => result.status === 200)).toHaveLength(1);
    expect(calls.filter(result => result.status === 409)).toHaveLength(1);
    expect(await QueueEntry.countDocuments({ queueDayId: (await QueueEntry.findById(checked.body.queueEntry.id))!.queueDayId, status: 'called' })).toBe(1);
  });

  it('delivers a patient-only live position update after a committed queue change', async () => {
    const seed = await todaySeed();
    const appointmentId = await book(seed.slot.id, seed.patientToken);
    const http = createServer(app);
    const io = createSocketServer(http, config);
    http.listen(0, '127.0.0.1'); await once(http, 'listening');
    const address = http.address();
    if (!address || typeof address === 'string') throw new Error('No socket address');
    const client: Socket = clientIo(`http://127.0.0.1:${address.port}`, { auth: { token: seed.patientToken }, transports: ['websocket'] });
    try {
      await new Promise<void>((resolve, reject) => { client.once('connect', resolve); client.once('connect_error', reject); });
      const positionEvent = new Promise<unknown>(resolve => client.once('queue:position', resolve));
      const checked = await request(app).post(`/api/v1/appointments/${appointmentId}/check-in`).set('Authorization', `Bearer ${seed.patientToken}`).send({});
      expect(checked.status).toBe(200);
      await dispatchOutbox(io, config, logger);
      const payload = await positionEvent as { queueVersion: number; tokenNumber: number; position: number };
      expect(payload.queueVersion).toBe(checked.body.queueVersion);
      expect(payload.position).toBe(1);
      expect(payload.tokenNumber).toBe(checked.body.queueEntry.tokenNumber);
    } finally { client.disconnect(); await new Promise<void>(resolve => io.close(() => resolve())); }
  });

  it('rejects unauthenticated sockets and never broadcasts staff or other-patient queue data to a patient', async () => {
    const seed = await todaySeed();
    const appointmentId = await book(seed.slot.id, seed.patientToken);
    const otherToken = await login(seed.patients[1]!.email!, seed.password);
    const http = createServer(app);
    const io = createSocketServer(http, config);
    http.listen(0, '127.0.0.1'); await once(http, 'listening');
    const address = http.address();
    if (!address || typeof address === 'string') throw new Error('No socket address');
    const url = `http://127.0.0.1:${address.port}`;
    const bad = clientIo(url, { transports: ['websocket'] });
    const other = clientIo(url, { auth: { token: otherToken }, transports: ['websocket'] });
    try {
      const rejected = await new Promise<Error>(resolve => bad.once('connect_error', resolve));
      expect(rejected.message).toBe('UNAUTHORIZED');
      await new Promise<void>((resolve, reject) => { other.once('connect', resolve); other.once('connect_error', reject); });
      let leaked = false;
      other.on('queue:position', () => { leaked = true; });
      other.on('queue:updated', () => { leaked = true; });
      const checked = await request(app).post(`/api/v1/appointments/${appointmentId}/check-in`).set('Authorization', `Bearer ${seed.patientToken}`).send({});
      expect(checked.status).toBe(200);
      await dispatchOutbox(io, config, logger);
      await new Promise(resolve => setTimeout(resolve, 100));
      expect(leaked).toBe(false);
    } finally { bad.disconnect(); other.disconnect(); await new Promise<void>(resolve => io.close(() => resolve())); }
  });
});
