import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';
import type { Logger } from 'pino';

declare global {
  namespace Express {
    interface Request {
      requestId: string;
    }
  }
}

export function requestId(logger: Logger): RequestHandler {
  return (req, res, next) => {
    const candidate = req.header('X-Request-Id');
    req.requestId = candidate && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(candidate) ? candidate : randomUUID();
    res.setHeader('X-Request-Id', req.requestId);
    const began = performance.now();
    res.on('finish', () => logger.info({ requestId: req.requestId, method: req.method, path: req.path, status: res.statusCode, durationMs: Math.round(performance.now() - began) }, 'request'));
    next();
  };
}
