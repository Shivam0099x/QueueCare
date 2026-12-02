import { createClient } from 'redis';
import type { Logger } from 'pino';

export type SchedulerMode = 'bullmq' | 'in_process';
export type RedisState = 'up' | 'down' | 'unused';

export class RedisConnection {
  private client?: ReturnType<typeof createClient>;
  private configured: boolean;
  mode: SchedulerMode = 'in_process';

  constructor(private readonly url?: string) {
    this.configured = Boolean(url);
  }

  async connect(logger: Logger): Promise<void> {
    if (!this.url) return;
    const client = createClient({ url: this.url, socket: { reconnectStrategy: false, connectTimeout: 2000 } });
    client.on('error', error => logger.warn({ err: error }, 'Redis error'));
    try {
      await client.connect();
      this.client = client;
      this.mode = 'bullmq';
    } catch (error) {
      logger.warn({ err: error }, 'Redis unavailable; in-process scheduler selected');
      client.destroy();
    }
  }

  async state(): Promise<RedisState> {
    if (!this.configured) return 'unused';
    if (!this.client?.isReady) return 'down';
    try {
      await this.client.ping();
      return 'up';
    } catch {
      return 'down';
    }
  }

  async close(): Promise<void> {
    if (this.client?.isOpen) await this.client.quit();
  }
}
