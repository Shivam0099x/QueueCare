import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import type { Logger } from 'pino';
import type { AppConfig } from './config/env.js';
import type { HealthDependencies } from './routes/health.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { appointmentsRouter } from './routes/appointments.js';
import { queueRouter } from './routes/queue.js';
import { managementRouter } from './routes/management.js';
import { experienceRouter } from './routes/experience.js';
import { AppError } from './utils/errors.js';
import { requestId } from './middleware/requestId.js';
import { notFound, errorHandler } from './middleware/error.js';

export function createApp(config: AppConfig, health: HealthDependencies, logger: Logger): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId(logger));
  app.use(helmet());
  app.use(cors({ origin(origin, callback) {
    if (!origin || config.CORS_ORIGINS.includes(origin)) callback(null, true);
    else callback(new AppError(403, 'FORBIDDEN', 'Origin is not allowed.'));
  }, credentials: true }));
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());
  app.use(healthRouter(health));
  app.use('/api/v1', authRouter(config));
  app.use('/api/v1', appointmentsRouter(config));
  app.use('/api/v1', queueRouter(config));
  app.use('/api/v1', managementRouter(config));
  app.use('/api/v1', experienceRouter(config));
  app.use(notFound);
  app.use(errorHandler(logger));
  return app;
}
