import { z } from 'zod';

const positiveInt = (fallback: number) => z.coerce.number().int().positive().default(fallback);
const mongoUrl = z.string().refine(value => /^mongodb(\+srv)?:\/\//.test(value), 'Must be a MongoDB URI');
const redisUrl = z.string().url().refine(value => /^rediss?:\/\//.test(value), 'Must be a Redis URI');
const origin = z.string().url().refine(value => /^https?:\/\//.test(value) && new URL(value).origin === value, 'Must be an exact HTTP origin');

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  MONGO_DB_ATLAS: mongoUrl,
  JWT_ACCESS_SECRET: z.string().min(32),
  CORS_ORIGINS: z.string().transform(value => value.split(',').map(x => x.trim())).pipe(z.array(origin).min(1)),
  REDIS_URL: redisUrl.optional(),
  PUBLIC_BASE_URL: origin.optional(),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  SLOT_WINDOW_DAYS: positiveInt(14),
  SLOT_STEP_MINUTES: positiveInt(5),
  SELF_CANCEL_CUTOFF_MINUTES: positiveInt(30),
  LATE_GRACE_MINUTES: positiveInt(10),
  NO_SHOW_GRACE_MINUTES: positiveInt(15),
  HOLD_TTL_MINUTES: positiveInt(5),
  DEFAULT_TRAVEL_MINUTES: positiveInt(10),
  JOB_POLL_SECONDS: positiveInt(30),
  JOB_LEASE_SECONDS: positiveInt(120)
});

export type AppConfig = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): AppConfig {
  return envSchema.parse(source);
}
