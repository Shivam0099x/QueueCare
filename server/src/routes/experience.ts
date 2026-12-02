import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { emptyBody, emptyParams, emptyQuery } from '../validators/auth.js';
import { appointmentParams } from '../validators/appointment.js';
import { idParam } from '../validators/queue.js';
import { experienceConfig, relevantTips, listNotifications, readNotification, runningLate, createFeedback } from '../services/experience.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i);
const experienceQuery = z.object({ appointmentId: objectId.optional() }).strict();
const tipsQuery = z.object({ appointmentId: objectId.optional(), context: z.enum(['waiting', 'after_visit', 'general', 'breathing', 'what_to_expect']) }).strict();
const notificationsQuery = z.object({ cursor: objectId.optional(), limit: z.coerce.number().int().min(1).max(100).default(20) }).strict();

export function experienceRouter(config: AppConfig) {
  const router = Router();
  router.get('/experience', authenticate(config), allowRoles('patient'), validate({ body: emptyBody.optional(), query: experienceQuery, params: emptyParams }), async (req, res) => res.json(await experienceConfig(req.principal!.id, res.locals.input.query.appointmentId)));
  router.get('/tips', authenticate(config), allowRoles('patient'), validate({ body: emptyBody.optional(), query: tipsQuery, params: emptyParams }), async (req, res) => res.json(await relevantTips(req.principal!.id, res.locals.input.query.context, res.locals.input.query.appointmentId)));
  router.get('/notifications', authenticate(config), allowRoles('patient'), validate({ body: emptyBody.optional(), query: notificationsQuery, params: emptyParams }), async (req, res) => res.json(await listNotifications(req.principal!.id, res.locals.input.query.limit, res.locals.input.query.cursor)));
  router.post('/notifications/:id/read', authenticate(config), allowRoles('patient'), validate({ body: emptyBody, query: emptyQuery, params: idParam }), async (req, res) => res.json(await readNotification(req.principal!.id, res.locals.input.params.id)));
  router.post('/appointments/:id/running-late', authenticate(config), allowRoles('patient'), validate({ body: z.object({ minutes: z.literal(10) }).strict(), query: emptyQuery, params: appointmentParams }), async (req, res) => res.json(await runningLate(req.principal!.id, res.locals.input.params.id)));
  router.post('/appointments/:id/feedback', authenticate(config), allowRoles('patient'), validate({ body: z.object({ rating: z.number().int().min(1).max(5) }).strict(), query: emptyQuery, params: appointmentParams }), async (req, res) => res.status(201).json(await createFeedback(req.principal!.id, res.locals.input.params.id, res.locals.input.body.rating)));
  return router;
}
