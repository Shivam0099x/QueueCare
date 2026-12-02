import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import type { Logger } from 'pino';
import { AppError } from '../utils/errors.js';

export const notFound: RequestHandler = (_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'Resource not found.'));

export function errorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, req, res, _next) => {
    let appError: AppError;
    if (error instanceof AppError) appError = error;
    else if (error instanceof ZodError) appError = new AppError(400, 'VALIDATION_ERROR', 'Invalid request.', { issues: error.issues.map(issue => ({ path: issue.path.join('.'), message: issue.message })) });
    else if (error instanceof SyntaxError && 'status' in error && error.status === 400) appError = new AppError(400, 'VALIDATION_ERROR', 'Malformed JSON.');
    else {
      logger.error({ err: error, requestId: req.requestId }, 'Unhandled request error');
      appError = new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
    }
    const body = { error: { code: appError.code, message: appError.message, ...(appError.details ? { details: appError.details } : {}) }, requestId: req.requestId };
    res.status(appError.status).json(body);
  };
}
