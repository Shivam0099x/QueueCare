import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../../src/config/db.js';
import { RedisConnection } from '../../src/config/redis.js';
import { DurableScheduler } from '../../src/jobs/scheduler.js';
import { ScheduledJob } from '../../src/models/ScheduledJob.js';
import { createLogger } from '../../src/utils/logger.js';
import { testConfig } from '../helpers/config.js';

const config = { ...testConfig(), JOB_POLL_SECONDS: 3600 };
beforeAll(async () => { const uri = new URL(process.env.TEST_MONGO_URI ?? config.MONGO_DB_ATLAS); uri.pathname = `/queuecare_jobs_test_${randomUUID().replaceAll('-', '')}`; await connectDatabase(uri.toString()); });
afterAll(async () => { if (mongoose.connection.readyState === 1) await mongoose.connection.dropDatabase(); await disconnectDatabase(); });

describe('durable in-process scheduler', () => {
  it('selects fallback without Redis and catches up a due job exactly once', async () => {
    const redis = new RedisConnection();
    expect(redis.mode).toBe('in_process');
    expect(await redis.state()).toBe('unused');
    const scheduler = new DurableScheduler('in_process', config, createLogger(config));
    const key = `reminder:catchup:${randomUUID()}`;
    await scheduler.scheduleUnique(key, new Date(Date.now() - 60_000), 'reminder');
    await scheduler.scheduleUnique(key, new Date(Date.now() - 60_000), 'reminder');
    expect(await ScheduledJob.countDocuments({ key })).toBe(1);
    await scheduler.start();
    await scheduler.stop();
    const job = await ScheduledJob.findOne({ key });
    expect(job?.status).toBe('succeeded');
    expect(job?.attempts).toBe(1);
  });
});
