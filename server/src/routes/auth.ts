import { Router } from 'express';
import type { AppConfig } from '../config/env.js';
import { authControllers } from '../controllers/auth.js';
import { authenticate } from '../middleware/auth.js';
import { credentialRateLimit, refreshRateLimit } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { emptyBody, emptyParams, emptyQuery, loginBody, registerBody } from '../validators/auth.js';
import { profilePatch } from '../validators/management.js';
import { updateMe } from '../services/management.js';

export function authRouter(config: AppConfig): Router {
  const router = Router();
  const ctrl = authControllers(config);
  router.post('/auth/register', credentialRateLimit, validate({ body: registerBody, query: emptyQuery, params: emptyParams }), ctrl.registerPatient);
  router.post('/auth/login', credentialRateLimit, validate({ body: loginBody, query: emptyQuery, params: emptyParams }), ctrl.loginUser);
  router.post('/auth/refresh', refreshRateLimit, validate({ body: emptyBody, query: emptyQuery, params: emptyParams }), ctrl.refresh);
  router.post('/auth/logout', validate({ body: emptyBody, query: emptyQuery, params: emptyParams }), ctrl.logoutUser);
  router.get('/me', authenticate(config), validate({ body: emptyBody.optional(), query: emptyQuery, params: emptyParams }), ctrl.me);
  router.patch('/me', authenticate(config), validate({ body: profilePatch, query: emptyQuery, params: emptyParams }), async (req, res) => res.json(await updateMe(req.principal!, res.locals.input.body)));
  return router;
}
