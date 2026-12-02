import type { RequestHandler } from 'express';
import type { AppConfig } from '../config/env.js';
import { getMe, login, logout, register, rotateRefresh } from '../services/auth.js';
import { AppError } from '../utils/errors.js';

const cookieName = 'queuecare_refresh';
function setRefreshCookie(res: Parameters<RequestHandler>[1], token: string, config: AppConfig) {
  res.cookie(cookieName, token, { httpOnly: true, secure: config.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth', maxAge: 30 * 24 * 60 * 60 * 1000 });
}

export function authControllers(config: AppConfig) {
  const registerPatient: RequestHandler = async (_req, res) => {
    const result = await register(res.locals.input.body, config);
    setRefreshCookie(res, result.refreshToken, config);
    res.status(201).json(result.body);
  };
  const loginUser: RequestHandler = async (_req, res) => {
    const result = await login(res.locals.input.body.contact, res.locals.input.body.password, config);
    setRefreshCookie(res, result.refreshToken, config);
    res.json(result.body);
  };
  const refresh: RequestHandler = async (req, res) => {
    if (req.header('X-Refresh-Request') !== '1') throw new AppError(403, 'FORBIDDEN', 'Refresh header is required.');
    const raw = req.cookies?.[cookieName];
    if (typeof raw !== 'string') throw new AppError(401, 'UNAUTHORIZED', 'Refresh token is required.');
    const result = await rotateRefresh(raw, config);
    setRefreshCookie(res, result.refreshToken, config);
    res.json(result.body);
  };
  const logoutUser: RequestHandler = async (req, res) => {
    await logout(req.cookies?.[cookieName], req.header('Authorization'), config);
    res.clearCookie(cookieName, { httpOnly: true, secure: config.NODE_ENV === 'production', sameSite: 'lax', path: '/api/v1/auth' });
    res.json({ loggedOut: true });
  };
  const me: RequestHandler = async (req, res) => res.json(await getMe(req.principal!.id));
  return { registerPatient, loginUser, refresh, logoutUser, me };
}
