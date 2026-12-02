import { createHash, randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { Types } from 'mongoose';
import { User } from '../models/User.js';
import { Clinic } from '../models/Clinic.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { AppError } from '../utils/errors.js';
import type { AppConfig } from '../config/env.js';
import type { z } from 'zod';
import type { registerBody } from '../validators/auth.js';

export type RegisterInput = z.infer<typeof registerBody>;
const refreshLifetimeMs = 30 * 24 * 60 * 60 * 1000;
const hashToken = (value: string) => createHash('sha256').update(value).digest('hex');

function publicUser(user: { _id: unknown; name: string; role: string; clinicId?: unknown }) {
  return { id: String(user._id), name: user.name, role: user.role, ...(user.clinicId ? { clinicId: String(user.clinicId) } : {}) };
}

function accessToken(user: { _id: unknown; role: string; clinicId?: unknown; tokenVersion: number }, config: AppConfig): string {
  return jwt.sign({ role: user.role, ...(user.clinicId ? { clinicId: String(user.clinicId) } : {}), tokenVersion: user.tokenVersion }, config.JWT_ACCESS_SECRET, { algorithm: 'HS256', subject: String(user._id), jwtid: randomUUID(), expiresIn: '15m' });
}

async function issueRefresh(userId: Types.ObjectId, familyId: string = randomUUID(), expiresAt = new Date(Date.now() + refreshLifetimeMs)): Promise<string> {
  const raw = randomBytes(32).toString('base64url');
  await RefreshToken.create({ userId, tokenHash: hashToken(raw), familyId, expiresAt });
  return raw;
}

function contactTaken(error: unknown): never {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) throw new AppError(409, 'CONTACT_TAKEN', 'That contact is already registered.');
  throw error;
}

export async function register(input: RegisterInput, config: AppConfig) {
  let user;
  try {
    user = await User.create({ role: 'patient', name: input.name, ...(input.email ? { email: input.email.toLowerCase() } : {}), ...(input.phone ? { phone: input.phone } : {}), passwordHash: await bcrypt.hash(input.password, 12) });
  } catch (error) {
    contactTaken(error);
  }
  const refreshToken = await issueRefresh(user._id);
  return { body: { user: publicUser(user), accessToken: accessToken(user, config) }, refreshToken };
}

export async function login(contact: string, password: string, config: AppConfig) {
  const normalized = contact.trim().toLowerCase();
  const user = await User.findOne(normalized.startsWith('+') ? { phone: normalized } : { email: normalized }).select('+passwordHash');
  if (!user || !user.active || !await bcrypt.compare(password, user.passwordHash)) throw new AppError(401, 'UNAUTHORIZED', 'Invalid credentials.');
  if (user.role !== 'patient') {
    const clinic = user.clinicId && await Clinic.findById(user.clinicId);
    if (!clinic?.active) throw new AppError(401, 'UNAUTHORIZED', 'Invalid credentials.');
  }
  user.lastLoginAt = new Date();
  await user.save();
  const refreshToken = await issueRefresh(user._id);
  return { body: { user: publicUser(user), accessToken: accessToken(user, config) }, refreshToken };
}

export async function rotateRefresh(raw: string, config: AppConfig) {
  const tokenHash = hashToken(raw);
  const now = new Date();
  const prior = await RefreshToken.findOneAndUpdate({ tokenHash, usedAt: null, revokedAt: null, expiresAt: { $gt: now } }, { $set: { usedAt: now } }, { returnDocument: 'after' });
  if (!prior) {
    const reused = await RefreshToken.findOne({ tokenHash });
    if (reused?.usedAt) {
      await RefreshToken.updateMany({ familyId: reused.familyId }, { $set: { revokedAt: now } });
      throw new AppError(401, 'TOKEN_REUSED', 'Refresh token has already been used.');
    }
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid refresh token.');
  }
  const user = await User.findById(prior.userId);
  if (!user?.active) throw new AppError(401, 'UNAUTHORIZED', 'Account is unavailable.');
  if (user.role !== 'patient') {
    const clinic = user.clinicId && await Clinic.findById(user.clinicId);
    if (!clinic?.active) throw new AppError(401, 'UNAUTHORIZED', 'Clinic is unavailable.');
  }
  const refreshToken = await issueRefresh(user._id, prior.familyId, prior.expiresAt);
  return { body: { accessToken: accessToken(user, config) }, refreshToken };
}

export async function logout(raw: string | undefined, bearer: string | undefined, config: AppConfig): Promise<void> {
  if (raw) {
    const token = await RefreshToken.findOne({ tokenHash: hashToken(raw) });
    if (token) await RefreshToken.updateMany({ familyId: token.familyId }, { $set: { revokedAt: new Date() } });
    return;
  }
  if (!bearer?.startsWith('Bearer ')) throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
  let decoded: string | jwt.JwtPayload;
  try { decoded = jwt.verify(bearer.slice(7), config.JWT_ACCESS_SECRET, { algorithms: ['HS256'] }); }
  catch { throw new AppError(401, 'UNAUTHORIZED', 'Invalid access token.'); }
  if (typeof decoded === 'string' || typeof decoded.sub !== 'string') throw new AppError(401, 'UNAUTHORIZED', 'Invalid access token.');
  const user = await User.findById(decoded.sub);
  if (!user?.active || user.tokenVersion !== decoded.tokenVersion) throw new AppError(401, 'UNAUTHORIZED', 'Account is unavailable.');
  await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
  await RefreshToken.updateMany({ userId: user._id }, { $set: { revokedAt: new Date() } });
}

export async function getMe(userId: string) {
  const user = await User.findById(userId);
  if (!user?.active) throw new AppError(401, 'UNAUTHORIZED', 'Account is unavailable.');
  return { user: { ...publicUser(user), ...(user.doctorId ? { doctorId: String(user.doctorId) } : {}), ...(user.email ? { email: user.email } : {}), ...(user.phone ? { phone: user.phone } : {}), themePreference: user.themePreference, preferredLanguage: user.preferredLanguage } };
}
