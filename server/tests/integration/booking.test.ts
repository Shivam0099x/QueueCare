import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { Appointment } from '../../src/models/Appointment.js';
import { Doctor } from '../../src/models/Doctor.js';
import { IdempotencyRecord } from '../../src/models/IdempotencyRecord.js';
import { RefreshToken } from '../../src/models/RefreshToken.js';
import { Slot } from '../../src/models/Slot.js';
import { User } from '../../src/models/User.js';
import { seedMinimal } from '../../src/seed/minimal.js';
import { bookAppointment } from '../../src/services/booking.js';
import { assertAppointmentTransition } from '../../src/services/appointmentState.js';
import { createLogger } from '../../src/utils/logger.js';
import { clinicLocalDate } from '../../src/utils/time.js';
import { testConfig } from '../helpers/config.js';

const config = testConfig();
const app = createApp(config, { mongo: async () => true, redis: async () => 'unused', schedulerMode: () => 'in_process' }, createLogger(config));
const key = () => randomUUID();

function isolatedUri(): string {
  const url = new URL(process.env.TEST_MONGO_URI ?? config.MONGO_DB_ATLAS);
  url.pathname = `/queuecare_booking_test_${randomUUID().replaceAll('-', '')}`;
  return url.toString();
}

beforeAll(async () => { await connectDatabase(isolatedUri()); });
afterAll(async () => { if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase(); await disconnectDatabase(); });

describe('atomic booking', () => {
  it('has exactly one winner for 20 parallel distinct patient requests', async () => {
    const seed = await seedMinimal(20);
    const tokens = await Promise.all(seed.patients.map(async patient => {
      const login = await request(app).post('/api/v1/auth/login').send({ contact: patient.email, password: seed.password });
      expect(login.status).toBe(200);
      return login.body.accessToken as string;
    }));
    const results = await Promise.all(tokens.map(token => request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${token}`).set('Idempotency-Key', key()).send({ slotId: seed.slot.id })));
    expect(results.filter(result => result.status === 201)).toHaveLength(1);
    const losers = results.filter(result => result.status !== 201);
    expect(losers).toHaveLength(19);
    expect(losers.every(result => result.status === 409 && result.body.error.code === 'SLOT_TAKEN')).toBe(true);
    const appointment = await Appointment.findOne({ slotId: seed.slot._id, status: 'booked' });
    const slot = await Slot.findById(seed.slot._id);
    expect(await Appointment.countDocuments({ slotId: seed.slot._id, status: 'booked' })).toBe(1);
    expect(String(slot?.appointmentId)).toBe(String(appointment?._id));
  });

  it('replays a booking key and rejects changed-body reuse', async () => {
    const seed = await seedMinimal();
    const login = await request(app).post('/api/v1/auth/login').send({ contact: seed.patients[0]!.email, password: seed.password });
    const token = login.body.accessToken as string;
    const sameKey = key();
    const send = (body: object) => request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${token}`).set('Idempotency-Key', sameKey).send(body);
    const first = await send({ slotId: seed.slot.id });
    const replay = await send({ slotId: seed.slot.id });
    expect(first.status).toBe(201);
    expect(replay.status).toBe(201);
    expect(replay.body).toEqual(first.body);
    const changed = await send({ slotId: seed.slot.id, visitCategory: 'child' });
    expect(changed.status).toBe(409);
    expect(changed.body.error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect(await IdempotencyRecord.countDocuments({ key: sameKey })).toBe(1);
  });

  it('returns the same appointment for concurrent retries with one key', async () => {
    const seed = await seedMinimal();
    const patientId = String(seed.patients[0]!._id);
    const sameKey = key();
    const input = { slotId: seed.slot.id, visitCategory: 'general' as const };
    const [first, second] = await Promise.all([bookAppointment(patientId, input, sameKey), bookAppointment(patientId, input, sameKey)]);
    expect(first).toEqual(second);
    expect(await Appointment.countDocuments({ slotId: seed.slot._id })).toBe(1);
  });

  it('rejects same-doctor/day and cross-doctor overlap', async () => {
    const seed = await seedMinimal();
    await bookAppointment(String(seed.patients[0]!._id), { slotId: seed.slot.id, visitCategory: 'general' }, key());
    const laterStart = new Date(seed.slot.endAt.getTime() + 30 * 60 * 1000);
    const later = await Slot.create({ clinicId: seed.clinic._id, doctorId: seed.doctor._id, startAt: laterStart, endAt: new Date(laterStart.getTime() + 15 * 60 * 1000), clinicLocalDate: clinicLocalDate(laterStart, seed.clinic.timezone), status: 'available', generationKey: `test-${key()}` });
    await expect(bookAppointment(String(seed.patients[0]!._id), { slotId: later.id, visitCategory: 'general' }, key())).rejects.toMatchObject({ code: 'DUPLICATE_BOOKING' });
    const secondDoctorUser = await User.create({ role: 'doctor', clinicId: seed.clinic._id, name: 'Dr Two', email: `doctor-${key()}@example.test`, passwordHash: seed.doctorUser.passwordHash });
    const secondDoctor = await Doctor.create({ clinicId: seed.clinic._id, userId: secondDoctorUser._id, name: 'Dr Two', speciality: 'General', defaultDurationMinutes: 15 });
    const overlap = await Slot.create({ clinicId: seed.clinic._id, doctorId: secondDoctor._id, startAt: seed.slot.startAt, endAt: seed.slot.endAt, clinicLocalDate: seed.slot.clinicLocalDate, status: 'available', generationKey: `test-${key()}` });
    await expect(bookAppointment(String(seed.patients[0]!._id), { slotId: overlap.id, visitCategory: 'general' }, key())).rejects.toMatchObject({ code: 'DUPLICATE_BOOKING' });
  });

  it('serializes two different slots requested by the same patient', async () => {
    const seed = await seedMinimal();
    const nextStart = new Date(seed.slot.endAt.getTime() + 15 * 60 * 1000);
    const other = await Slot.create({ clinicId: seed.clinic._id, doctorId: seed.doctor._id, startAt: nextStart, endAt: new Date(nextStart.getTime() + 15 * 60 * 1000), clinicLocalDate: clinicLocalDate(nextStart, seed.clinic.timezone), status: 'available', generationKey: `test-${key()}` });
    const results = await Promise.allSettled([seed.slot, other].map(slot => bookAppointment(String(seed.patients[0]!._id), { slotId: slot.id, visitCategory: 'general' }, key())));
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter(result => result.status === 'rejected').map(result => (result as PromiseRejectedResult).reason.code)).toEqual(['DUPLICATE_BOOKING']);
  });

  it('rolls back the slot after an injected failure', async () => {
    const seed = await seedMinimal();
    const patientId = String(seed.patients[0]!._id);
    const idempotency = key();
    await expect(bookAppointment(patientId, { slotId: seed.slot.id, visitCategory: 'general' }, idempotency, { afterSlotReserved: async () => { throw new Error('injected failure'); } })).rejects.toThrow('injected failure');
    expect((await Slot.findById(seed.slot._id))?.status).toBe('available');
    expect(await Appointment.countDocuments({ slotId: seed.slot._id })).toBe(0);
    expect(await IdempotencyRecord.countDocuments({ key: idempotency })).toBe(0);
  });

  it('enforces unique active slot and legal appointment transitions', async () => {
    const seed = await seedMinimal();
    await bookAppointment(String(seed.patients[0]!._id), { slotId: seed.slot.id, visitCategory: 'general' }, key());
    await expect(Appointment.create({ clinicId: seed.clinic._id, doctorId: seed.doctor._id, patientId: seed.patients[1]!._id, slotId: seed.slot._id, clinicLocalDate: seed.slot.clinicLocalDate, startAt: seed.slot.startAt, endAt: seed.slot.endAt, status: 'booked', visitCategory: 'general' })).rejects.toMatchObject({ code: 11000 });
    expect(() => assertAppointmentTransition('completed', 'booked')).toThrowError(expect.objectContaining({ code: 'ILLEGAL_TRANSITION' }));
    expect(() => assertAppointmentTransition('booked', 'checked_in')).not.toThrow();
  });

  it('rotates refresh tokens and keeps patient ownership and roles isolated', async () => {
    const seed = await seedMinimal();
    const login = await request(app).post('/api/v1/auth/login').send({ contact: seed.patients[0]!.email, password: seed.password });
    expect(login.status).toBe(200);
    const cookie = (login.headers['set-cookie'] as string[] | undefined)?.[0];
    expect(cookie).toBeDefined();
    const refresh = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie!).set('X-Refresh-Request', '1').send({});
    expect(refresh.status).toBe(200);
    const familyTokens = await RefreshToken.find({ userId: seed.patients[0]!._id }).sort({ createdAt: 1 });
    expect(familyTokens).toHaveLength(2);
    expect(familyTokens[0]!.expiresAt.getTime()).toBe(familyTokens[1]!.expiresAt.getTime());
    const reused = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookie!).set('X-Refresh-Request', '1').send({});
    expect(reused.status).toBe(401);
    expect(reused.body.error.code).toBe('TOKEN_REUSED');
    const rotatedCookie = (refresh.headers['set-cookie'] as string[] | undefined)?.[0];
    expect(rotatedCookie).toBeDefined();
    const revoked = await request(app).post('/api/v1/auth/refresh').set('Cookie', rotatedCookie!).set('X-Refresh-Request', '1').send({});
    expect(revoked.status).toBe(401);
    const doctorLogin = await request(app).post('/api/v1/auth/login').send({ contact: seed.doctorUser.email, password: seed.password });
    const forbidden = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${doctorLogin.body.accessToken}`).set('Idempotency-Key', key()).send({ slotId: seed.slot.id });
    expect(forbidden.status).toBe(403);
    const result = await bookAppointment(String(seed.patients[0]!._id), { slotId: seed.slot.id, visitCategory: 'general' }, key());
    const otherLogin = await request(app).post('/api/v1/auth/login').send({ contact: seed.patients[1]!.email, password: seed.password });
    const hidden = await request(app).get(`/api/v1/appointments/${(result.body.appointment as { id: string }).id}`).set('Authorization', `Bearer ${otherLogin.body.accessToken}`);
    expect(hidden.status).toBe(404);
  });

  it('registers a patient and revokes a bearer token on logout', async () => {
    const email = `new-${key()}@example.test`;
    const registration = await request(app).post('/api/v1/auth/register').send({ name: 'New Patient', email, password: 'long-password-123' });
    expect(registration.status).toBe(201);
    expect(registration.body.user.role).toBe('patient');
    expect(registration.body.user.passwordHash).toBeUndefined();
    const bearer = `Bearer ${registration.body.accessToken}`;
    const before = await request(app).get('/api/v1/me').set('Authorization', bearer);
    expect(before.status).toBe(200);
    const logout = await request(app).post('/api/v1/auth/logout').set('Authorization', bearer).send({});
    expect(logout.status).toBe(200);
    const after = await request(app).get('/api/v1/me').set('Authorization', bearer);
    expect(after.status).toBe(401);
  });
});
