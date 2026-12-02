import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import type { RedisState, SchedulerMode } from '../config/redis.js';

export interface HealthDependencies {
  mongo: () => Promise<boolean>;
  redis: () => Promise<RedisState>;
  schedulerMode: () => SchedulerMode;
}

export function healthRouter(deps: HealthDependencies): Router {
  const router = Router();
  router.get('/health', validate({ body: z.object({}).strict().optional(), query: z.object({}).strict(), params: z.object({}).strict() }), async (_req, res) => {
    const [mongo, redis] = await Promise.all([deps.mongo(), deps.redis()]);
    const status = mongo ? 'ok' : 'degraded';
    res.status(mongo ? 200 : 503).json({ status, mongo: mongo ? 'up' : 'down', schedulerMode: deps.schedulerMode(), redis });
  });
  return router;
}
