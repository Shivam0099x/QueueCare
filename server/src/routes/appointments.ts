import { Router } from 'express';
import type { AppConfig } from '../config/env.js';
import { createAppointment, getAppointment } from '../controllers/appointments.js';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { bookingBody, appointmentParams } from '../validators/appointment.js';
import { emptyBody, emptyParams, emptyQuery } from '../validators/auth.js';

export function appointmentsRouter(config: AppConfig): Router {
  const router = Router();
  router.use(authenticate(config), allowRoles('patient'));
  router.post('/appointments', validate({ body: bookingBody, query: emptyQuery, params: emptyParams }), createAppointment);
  router.get('/appointments/:id', validate({ body: emptyBody.optional(), query: emptyQuery, params: appointmentParams }), getAppointment);
  return router;
}
