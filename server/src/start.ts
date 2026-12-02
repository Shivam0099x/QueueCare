import 'dotenv/config';
import { createServer } from 'node:http';
import { parseEnv } from './config/env.js';
import { connectDatabase, disconnectDatabase, pingDatabase } from './config/db.js';
import { RedisConnection } from './config/redis.js';
import { createLogger } from './utils/logger.js';
import { createApp } from './app.js';
import { createSocketServer } from './sockets/server.js';
import { startOutboxDispatcher } from './services/outbox.js';
import { DurableScheduler } from './jobs/scheduler.js';

const config = parseEnv(process.env);
const logger = createLogger(config);
const redis = new RedisConnection(config.REDIS_URL);

async function main(): Promise<void> {
  await connectDatabase(config.MONGO_DB_ATLAS);
  await redis.connect(logger);
  const app = createApp(config, { mongo: pingDatabase, redis: () => redis.state(), schedulerMode: () => redis.mode }, logger);
  const server = createServer(app);
  const io = createSocketServer(server, config);
  const stopOutbox = startOutboxDispatcher(io, config, logger);
  const jobs = new DurableScheduler(redis.mode, config, logger);
  await jobs.start();
  server.listen(config.PORT, () => logger.info({ port: config.PORT, schedulerMode: redis.mode }, 'QueueCare API listening'));
  let stopping = false;
  async function shutdown(signal: string): Promise<void> {
    if (stopping) return;
    stopping = true;
    logger.info({ signal }, 'Shutting down');
    stopOutbox();
    await jobs.stop();
    await new Promise<void>(resolve => io.close(() => resolve()));
    const closeServer = new Promise<void>(resolve => server.close(() => resolve()));
    const timeout = setTimeout(() => server.closeAllConnections(), 5000);
    await closeServer;
    clearTimeout(timeout);
    await Promise.allSettled([redis.close(), disconnectDatabase()]);
    process.exitCode = 0;
  }
  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch(error => {
  logger.fatal({ err: error }, 'Startup failed');
  process.exitCode = 1;
});
