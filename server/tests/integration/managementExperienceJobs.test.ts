import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../../src/app.js';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { runJob } from '../../src/jobs/handlers.js';
import { Appointment } from '../../src/models/Appointment.js';
import { Clinic } from '../../src/models/Clinic.js';
import { Doctor } from '../../src/models/Doctor.js';
import { Notification } from '../../src/models/Notification.js';
import { Slot } from '../../src/models/Slot.js';
import { User } from '../../src/models/User.js';
import { seedDemo } from '../../src/seed/demo.js';
import { createLogger } from '../../src/utils/logger.js';
import { testConfig } from '../helpers/config.js';

const config = testConfig();
const app = createApp(config, { mongo: async () => true, redis: async () => 'unused', schedulerMode: () => 'in_process' }, createLogger(config));
let seed: Awaited<ReturnType<typeof seedDemo>>;
beforeAll(async () => {
  const uri = new URL(process.env.TEST_MONGO_URI ?? config.MONGO_DB_ATLAS);
  uri.pathname = `/queuecare_features_test_${randomUUID().replaceAll('-', '')}`;
  await connectDatabase(uri.toString());
  seed = await seedDemo('demo-password-123');
});
afterAll(async () => { if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase(); await disconnectDatabase(); });
async function token(contact: string) {
  const response = await request(app).post('/api/v1/auth/login').send({ contact, password: 'demo-password-123' });
  expect(response.status).toBe(200);
  return response.body.accessToken as string;
}

describe('management, experience and jobs', () => {
  it('seeds idempotently and exposes only public clinic and doctor profiles', async () => {
    await seedDemo('demo-password-123');
    expect(await Clinic.countDocuments({ name: 'QueueCare Demo Clinic' })).toBe(1);
    expect(await Doctor.countDocuments({ clinicId: seed.clinic._id })).toBe(3);
    expect(await User.countDocuments({ email: { $regex: '@queuecare.demo$' } })).toBe(8);
    const clinics = await request(app).get('/api/v1/clinics');
    expect(clinics.status).toBe(200);
    expect(clinics.body.items[0].passwordHash).toBeUndefined();
    const doctors = await request(app).get(`/api/v1/clinics/${seed.clinic.id}/doctors`);
    expect(doctors.body.items).toHaveLength(3);
    const slots = await request(app).get(`/api/v1/doctors/${seed.doctors[0]!.id}/slots`).query({ from: seed.slots[0]!.clinicLocalDate, to: seed.slots[0]!.clinicLocalDate });
    expect(slots.body.items.length).toBeGreaterThan(0);
  });

  it('lets admin provision staff and doctor manage an availability override in scope', async () => {
    const admin = await token('admin@queuecare.demo');
    const doctor = await token('asha@queuecare.demo');
    const created = await request(app).post(`/api/v1/clinics/${seed.clinic.id}/staff`).set('Authorization', `Bearer ${admin}`).send({ name: 'Extra Reception', email: `extra-${randomUUID()}@example.test`, password: 'demo-password-123', role: 'receptionist' });
    expect(created.status).toBe(201);
    const date = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const override = await request(app).put(`/api/v1/doctors/${seed.doctors[0]!.id}/availability/overrides/${date}`).set('Authorization', `Bearer ${doctor}`).send({ kind: 'extra_hours', intervals: [{ startMinute: 600, endMinute: 660 }] });
    expect(override.status).toBe(200);
    const generated = await request(app).post(`/api/v1/doctors/${seed.doctors[0]!.id}/slots/generate`).set('Authorization', `Bearer ${doctor}`).send({ from: date, to: date });
    expect(generated.status).toBe(200);
    expect(generated.body.created).toBeGreaterThan(0);
    const patient = await token('aarav@queuecare.demo');
    const forbidden = await request(app).post(`/api/v1/doctors/${seed.doctors[0]!.id}/slots/generate`).set('Authorization', `Bearer ${patient}`).send({ from: date, to: date });
    expect(forbidden.status).toBe(403);
  });

  it('resolves experience, tips and profile theme choice for the patient only', async () => {
    const patient = await token('aarav@queuecare.demo');
    const booked = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${patient}`).set('Idempotency-Key', randomUUID()).send({ slotId: seed.slots[0]!.id, visitCategory: 'pregnancy' });
    expect(booked.status).toBe(201);
    const appointmentId = booked.body.appointment.id as string;
    const experience = await request(app).get('/api/v1/experience').query({ appointmentId }).set('Authorization', `Bearer ${patient}`);
    expect(experience.body.themeKey).toBe('maternity');
    expect(experience.body.greeting).toContain('Aarav');
    const profile = await request(app).patch('/api/v1/me').set('Authorization', `Bearer ${patient}`).send({ themePreference: 'calm' });
    expect(profile.status).toBe(200);
    const changed = await request(app).get('/api/v1/experience').query({ appointmentId }).set('Authorization', `Bearer ${patient}`);
    expect(changed.body.themeKey).toBe('calm');
    const tips = await request(app).get('/api/v1/tips').query({ appointmentId, context: 'waiting' }).set('Authorization', `Bearer ${patient}`);
    expect(tips.status).toBe(200);
    expect(tips.body.items.length).toBeGreaterThan(0);
    const other = await token('maya@queuecare.demo');
    const hidden = await request(app).get('/api/v1/experience').query({ appointmentId }).set('Authorization', `Bearer ${other}`);
    expect(hidden.status).toBe(404);
  });

  it('creates reminders once and marks an unvisited past appointment no-show', async () => {
    const patient = await token('maya@queuecare.demo');
    const booked = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${patient}`).set('Idempotency-Key', randomUUID()).send({ slotId: seed.slots[1]!.id });
    expect(booked.status).toBe(201);
    const id = booked.body.appointment.id as string;
    await runJob('reminder', config);
    await runJob('reminder', config);
    expect(await Notification.countDocuments({ appointmentId: id, kind: 'reminder_24h' })).toBe(1);
    expect(await Notification.countDocuments({ appointmentId: id, kind: 'reminder_1h' })).toBe(1);
    await Appointment.updateOne({ _id: id }, { $set: { startAt: new Date(Date.now() - 60 * 60_000) } });
    await runJob('staleCleanup', config);
    expect((await Appointment.findById(id))?.status).toBe('no_show');
    expect((await Slot.findById(seed.slots[1]!._id))?.status).toBe('booked');
  });

  it('supports running-late, leave-now, doctor delay, post-visit care and one feedback rating', async () => {
    const patient = await token('riya@queuecare.demo');
    const doctor = await token('farah@queuecare.demo');
    const booked = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${patient}`).set('Idempotency-Key', randomUUID()).send({ slotId: seed.slots[2]!.id });
    expect(booked.status).toBe(201);
    const id = booked.body.appointment.id as string;
    const late = await request(app).post(`/api/v1/appointments/${id}/running-late`).set('Authorization', `Bearer ${patient}`).send({ minutes: 10 });
    expect(late.status).toBe(200);
    const lateAgain = await request(app).post(`/api/v1/appointments/${id}/running-late`).set('Authorization', `Bearer ${patient}`).send({ minutes: 10 });
    expect(lateAgain.status).toBe(409);
    const profile = await request(app).patch('/api/v1/me').set('Authorization', `Bearer ${patient}`).send({ travelMinutes: 60 });
    expect(profile.status).toBe(200);
    await runJob('leaveNow', config);
    await runJob('leaveNow', config);
    expect(await Notification.countDocuments({ appointmentId: id, kind: 'leave_now' })).toBe(1);
    const checked = await request(app).post(`/api/v1/appointments/${id}/check-in`).set('Authorization', `Bearer ${patient}`).send({});
    expect(checked.status).toBe(200);
    const delay = await request(app).patch(`/api/v1/doctors/${seed.doctors[2]!.id}/status`).set('Authorization', `Bearer ${doctor}`).send({ delayMinutes: 15 });
    expect(delay.status).toBe(200);
    expect(await Notification.countDocuments({ appointmentId: id, kind: 'doctor_delay' })).toBe(1);
    const queue = await request(app).get(`/api/v1/doctors/${seed.doctors[2]!.id}/queue`).set('Authorization', `Bearer ${doctor}`);
    const called = await request(app).post(`/api/v1/doctors/${seed.doctors[2]!.id}/call-next`).set('Authorization', `Bearer ${doctor}`).send({ expectedVersion: queue.body.queueVersion });
    expect(called.status).toBe(200);
    const entryId = called.body.queueEntry.id as string;
    const started = await request(app).post(`/api/v1/queue-entries/${entryId}/start`).set('Authorization', `Bearer ${doctor}`).send({});
    expect(started.status).toBe(200);
    const completed = await request(app).post(`/api/v1/queue-entries/${entryId}/complete`).set('Authorization', `Bearer ${doctor}`).send({});
    expect(completed.status).toBe(200);
    expect((await Appointment.findById(id))?.status).toBe('completed');
    expect(await Notification.countDocuments({ appointmentId: id, kind: 'post_visit' })).toBe(1);
    const feedback = await request(app).post(`/api/v1/appointments/${id}/feedback`).set('Authorization', `Bearer ${patient}`).send({ rating: 5 });
    expect(feedback.status).toBe(201);
    const again = await request(app).post(`/api/v1/appointments/${id}/feedback`).set('Authorization', `Bearer ${patient}`).send({ rating: 5 });
    expect(again.status).toBe(409);
  });
});
