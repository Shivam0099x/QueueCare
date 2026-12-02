import type { RequestHandler } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { User, userRoles } from '../models/User.js';
import { Clinic } from '../models/Clinic.js';
import type { AppConfig } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export interface Principal {
  id: string;
  role: typeof userRoles[number];
  clinicId?: string;
  doctorId?: string;
}

declare global {
  namespace Express {
    interface Request {
      principal?: Principal;
    }
  }
}

export function authenticate(config: AppConfig): RequestHandler {
  return async (req, _res, next) => {
    try {
      const header = req.header('Authorization');
      if (!header?.startsWith('Bearer ')) throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
      let token: JwtPayload;
      try {
        const decoded = jwt.verify(header.slice(7), config.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
        if (typeof decoded === 'string') throw new Error('Invalid payload');
        token = decoded;
      } catch {
        throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired access token.');
      }
      if (typeof token.sub !== 'string' || typeof token.role !== 'string' || !userRoles.includes(token.role as Principal['role'])) throw new AppError(401, 'UNAUTHORIZED', 'Invalid access token.');
      const user = await User.findById(token.sub);
      if (!user?.active || user.tokenVersion !== token.tokenVersion || user.role !== token.role) throw new AppError(401, 'UNAUTHORIZED', 'Account is unavailable.');
      if (user.role !== 'patient') {
        if (!user.clinicId || String(user.clinicId) !== token.clinicId) throw new AppError(401, 'UNAUTHORIZED', 'Invalid clinic scope.');
        const clinic = await Clinic.findById(user.clinicId);
        if (!clinic?.active) throw new AppError(401, 'UNAUTHORIZED', 'Clinic is unavailable.');
      }
      req.principal = { id: String(user._id), role: user.role as Principal['role'], ...(user.clinicId ? { clinicId: String(user.clinicId) } : {}), ...(user.doctorId ? { doctorId: String(user.doctorId) } : {}) };
      next();
    } catch (error) {
      next(error);
    }
  };
}
