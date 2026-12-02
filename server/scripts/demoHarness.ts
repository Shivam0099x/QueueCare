import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { parseEnv } from '../src/config/env.js';
import { connectDatabase, disconnectDatabase, pingDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { createLogger } from '../src/utils/logger.js';
import { createSocketServer } from '../src/sockets/server.js';
import { startOutboxDispatcher } from '../src/services/outbox.js';
import { seedDemo } from '../src/seed/demo.js';

export async function demoHarness() {
  const config = parseEnv(process.env);
  const uri = new URL(config.MONGO_DB_ATLAS);
  uri.pathname = `/queuecare_smoke_${randomUUID().replaceAll('-', '')}`;
  await connectDatabase(uri.toString());
  const seed = await seedDemo(process.env.DEMO_SEED_PASSWORD ?? `Demo-${randomUUID()}!`);
  const logger = createLogger(config);
  const http = createServer(createApp(config, { mongo: pingDatabase, redis: async () => 'unused', schedulerMode: () => 'in_process' }, logger));
  const io = createSocketServer(http, config);
  const stopOutbox = startOutboxDispatcher(io, config, logger);
  http.listen(0, '127.0.0.1');
  await once(http, 'listening');
  const address = http.address();
  if (!address || typeof address === 'string') throw new Error('No HTTP address');
  const base = `http://127.0.0.1:${address.port}/api/v1`;
  async function close() {
    stopOutbox();
    await new Promise<void>(resolve => io.close(() => resolve()));
    await mongoose.connection.dropDatabase();
    await disconnectDatabase();
  }
  return { base, seed, close };
}

export async function login(base: string, contact: string, password: string) {
  const response = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contact, password }) });
  if (!response.ok) throw new Error(`Login failed: ${response.status}`);
  return (await response.json() as { accessToken: string }).accessToken;
}

export async function post(base: string, path: string, token: string, body: object, key?: string) {
  const response = await fetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(key ? { 'Idempotency-Key': key } : {}) }, body: JSON.stringify(body) });
  return { status: response.status, body: await response.json() as Record<string, unknown> };
}
