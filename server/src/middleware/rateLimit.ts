import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { Request } from 'express';
import { AppError } from '../utils/errors.js';

const ip = (req: Request) => ipKeyGenerator(req.ip ?? '127.0.0.1');
const rejection = (_req: Request, _res: unknown, next: (error: Error) => void) => next(new AppError(429, 'RATE_LIMITED', 'Please try again later.'));

export const credentialRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: req => `${ip(req)}:${String(req.body?.contact ?? req.body?.email ?? req.body?.phone ?? '').toLowerCase()}`,
  handler: rejection
});

export const refreshRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: ip,
  handler: rejection
});
