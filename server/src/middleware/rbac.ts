import type { RequestHandler } from 'express';
import type { Principal } from './auth.js';
import { AppError } from '../utils/errors.js';

export function allowRoles(...roles: Principal['role'][]): RequestHandler {
  return (req, _res, next) => {
    if (!req.principal) return next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
    if (!roles.includes(req.principal.role)) return next(new AppError(403, 'FORBIDDEN', 'This action is not allowed.'));
    next();
  };
}
