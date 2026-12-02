import { Router } from 'express';
import type { AppConfig } from '../config/env.js';
import { appointmentActionControllers, createAppointment, getAppointment, getAppointments } from '../controllers/appointments.js';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { bookingBody, appointmentParams, cancelBody, rescheduleBody } from '../validators/appointment.js';
import { emptyBody, emptyParams, emptyQuery } from '../validators/auth.js';
import { appointmentListQuery } from '../validators/management.js';

export function appointmentsRouter(config: AppConfig): Router {
  const router = Router();
  const actions = appointmentActionControllers(config);
  router.post('/appointments', authenticate(config), allowRoles('patient'), validate({ body: bookingBody, query: emptyQuery, params: emptyParams }), createAppointment);
  router.get('/appointments', authenticate(config), validate({ body: emptyBody.optional(), query: appointmentListQuery, params: emptyParams }), getAppointments);
  router.get('/appointments/:id', authenticate(config), validate({ body: emptyBody.optional(), query: emptyQuery, params: appointmentParams }), getAppointment);
  router.post('/appointments/:id/cancel', authenticate(config), allowRoles('patient', 'receptionist', 'clinic_admin'), validate({ body: cancelBody, query: emptyQuery, params: appointmentParams }), actions.cancel);
  router.post('/appointments/:id/reschedule', authenticate(config), allowRoles('patient', 'receptionist', 'clinic_admin'), validate({ body: rescheduleBody, query: emptyQuery, params: appointmentParams }), actions.reschedule);
  router.post('/appointments/:id/check-in', authenticate(config), allowRoles('patient', 'receptionist', 'clinic_admin'), validate({ body: emptyBody, query: emptyQuery, params: appointmentParams }), actions.checkInAppointment);
  return router;
}
