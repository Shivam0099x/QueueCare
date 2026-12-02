import { randomUUID, createHash } from 'node:crypto';
import { Queue, Worker } from 'bullmq';
import type { Logger } from 'pino';
import type { AppConfig } from '../config/env.js';
import type { SchedulerMode } from '../config/redis.js';
import { ScheduledJob } from '../models/ScheduledJob.js';
import { JobLease } from '../models/JobLease.js';
import { runJob, type JobKind } from './handlers.js';

export interface JobScheduler { mode: SchedulerMode; start(): Promise<void>; stop(): Promise<void>; scheduleUnique(key: string, runAt: Date, kind: JobKind, payload?: Record<string, unknown>): Promise<void>; cancel(key: string): Promise<void> }
export class DurableScheduler implements JobScheduler {
  private readonly owner = randomUUID();
  private queue?: Queue;
  private worker?: Worker;
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  constructor(public readonly mode: SchedulerMode, private readonly config: AppConfig, private readonly logger: Logger) {}

  async scheduleUnique(key: string, runAt: Date, kind: JobKind, payload: Record<string, unknown> = {}) {
    await ScheduledJob.updateOne({ key }, { $setOnInsert: { kind, runAt, payload, status: 'due', attempts: 0 } }, { upsert: true });
  }
  async cancel(key: string) { await ScheduledJob.updateOne({ key, status: 'due' }, { $set: { status: 'cancelled' } }); }

  private async runDueKey(key: string) {
    const now = new Date();
    const lease = await JobLease.findOneAndUpdate({ key, $or: [{ expiresAt: { $lte: now } }, { ownerId: this.owner }] }, { $set: { ownerId: this.owner, expiresAt: new Date(now.getTime() + this.config.JOB_LEASE_SECONDS * 1000) } }, { upsert: true, returnDocument: 'after' }).catch(() => null);
    if (!lease) return;
    const job = await ScheduledJob.findOneAndUpdate({ key, status: 'due', runAt: { $lte: now } }, { $set: { status: 'running' }, $inc: { attempts: 1 } }, { returnDocument: 'after' });
    if (!job) return;
    try {
      await runJob(job.kind as JobKind, this.config);
      job.status = 'succeeded'; job.completedAt = new Date(); await job.save();
      await JobLease.updateOne({ key, ownerId: this.owner }, { $set: { lastSucceededAt: new Date(), expiresAt: new Date() } });
    } catch (error) {
      this.logger.error({ err: error, jobKey: key }, 'Job failed');
      job.status = job.attempts >= 5 ? 'failed' : 'due';
      job.runAt = new Date(Date.now() + Math.min(80_000, 5_000 * 2 ** (job.attempts - 1)));
      job.lastErrorCode = error instanceof Error ? error.name : 'UNKNOWN';
      await job.save();
    }
  }

  private async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const now = new Date();
      const minute = new Date(Math.floor(now.getTime() / 60_000) * 60_000).toISOString();
      await ScheduledJob.updateMany({ status: 'running', updatedAt: { $lt: new Date(now.getTime() - this.config.JOB_LEASE_SECONDS * 1000) } }, { $set: { status: 'due', runAt: now } });
      await this.scheduleUnique(`slotGeneration:${now.toISOString().slice(0, 10)}`, now, 'slotGeneration');
      for (const kind of ['reminder', 'leaveNow', 'staleCleanup', 'skipReturn', 'queueHousekeeping'] as JobKind[]) await this.scheduleUnique(`${kind}:${minute}`, now, kind);
      const due = await ScheduledJob.find({ status: 'due', runAt: { $lte: now } }).sort({ runAt: 1 }).limit(50);
      if (this.mode === 'bullmq' && this.queue) {
        for (const job of due) await this.queue.add('run', { key: job.key }, { jobId: createHash('sha256').update(job.key).digest('hex'), attempts: 5, backoff: { type: 'exponential', delay: 5000 }, removeOnComplete: true });
      } else {
        for (const job of due) await this.runDueKey(job.key);
      }
    } finally { this.busy = false; }
  }

  async start() {
    if (this.mode === 'bullmq' && this.config.REDIS_URL) {
      const url = new URL(this.config.REDIS_URL);
      const connection = { host: url.hostname, port: Number(url.port || 6379), username: url.username || undefined, password: url.password || undefined, tls: url.protocol === 'rediss:' ? {} : undefined, maxRetriesPerRequest: null };
      this.queue = new Queue('queuecare', { connection });
      this.queue.on('error', error => this.logger.error({ err: error }, 'BullMQ queue error'));
      this.worker = new Worker('queuecare', async job => { await this.runDueKey(job.data.key as string); }, { connection });
      this.worker.on('error', error => this.logger.error({ err: error }, 'BullMQ worker error'));
    }
    this.timer = setInterval(() => { void this.tick().catch(error => this.logger.error({ err: error }, 'Scheduler tick failed')); }, this.config.JOB_POLL_SECONDS * 1000);
    await this.tick();
  }
  async stop() { if (this.timer) clearInterval(this.timer); await this.worker?.close(); await this.queue?.close(); }
}
