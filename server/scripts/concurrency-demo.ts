import 'dotenv/config';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase, pingDatabase } from '../src/config/db.js';
import { parseEnv } from '../src/config/env.js';
import { Appointment } from '../src/models/Appointment.js';
import { Slot } from '../src/models/Slot.js';
import { seedMinimal } from '../src/seed/minimal.js';
import { createLogger } from '../src/utils/logger.js';

const config = parseEnv(process.env);
const count = Number(process.env.DEMO_REQUESTS ?? 20);
if (!Number.isInteger(count) || count < 2 || count > 100) throw new Error('DEMO_REQUESTS must be 2..100');
const logger = createLogger(config);

async function main() {
  const demoUri = new URL(config.MONGO_DB_ATLAS);
  demoUri.pathname = `/queuecare_demo_${randomUUID().replaceAll('-', '')}`;
  await connectDatabase(demoUri.toString());
  let server: Server | undefined;
  try {
    const seeded = await seedMinimal(count);
    const app = createApp(config, { mongo: pingDatabase, redis: async () => 'unused', schedulerMode: () => 'in_process' }, logger);
    server = createServer(app);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No HTTP address');
    const base = `http://127.0.0.1:${address.port}/api/v1`;
    const tokens = await Promise.all(seeded.patients.map(async patient => {
      const response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contact: patient.email, password: seeded.password }) });
      if (response.status !== 200) throw new Error(`Login failed: ${response.status}`);
      const body = await response.json() as { accessToken: string };
      return body.accessToken;
    }));
    const results = await Promise.all(tokens.map((token, index) => fetch(`${base}/appointments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'Idempotency-Key': `demo-${seeded.slot.id}-${index}` }, body: JSON.stringify({ slotId: seeded.slot.id })
    })));
    const winners = results.filter(result => result.status === 201);
    const losers = results.filter(result => result.status === 409);
    const loserBodies = await Promise.all(losers.map(result => result.json() as Promise<{ error?: { code?: string } }>));
    const appointmentCount = await Appointment.countDocuments({ slotId: seeded.slot._id, status: 'booked' });
    const slot = await Slot.findById(seeded.slot._id);
    const appointment = await Appointment.findOne({ slotId: seeded.slot._id, status: 'booked' });
    if (winners.length !== 1 || losers.length !== count - 1 || loserBodies.some(body => body.error?.code !== 'SLOT_TAKEN') || appointmentCount !== 1 || String(slot?.appointmentId) !== String(appointment?._id)) {
      throw new Error(`Concurrency assertion failed: statuses=${results.map(result => result.status).join(',')}, appointments=${appointmentCount}`);
    }
    process.stdout.write(`PASS: ${count} parallel requests, one 201, ${count - 1} SLOT_TAKEN conflicts, one matching appointment and slot.\n`);
  } finally {
    if (server?.listening) await new Promise<void>(resolve => server!.close(() => resolve()));
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  }
}

main().catch(async error => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  if (mongoose.connection.readyState !== 0) await disconnectDatabase();
  process.exitCode = 1;
});
