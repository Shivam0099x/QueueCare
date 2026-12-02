import { Router } from 'express';
import type { AppConfig } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { emptyBody, emptyQuery } from '../validators/auth.js';
import { callBody, clinicParam, doctorParam, doctorStatusBody, idParam, patientQueueQuery, priorityBody, queueDateQuery, reasonBody, receptionQueueQuery, reorderBody, skipBody, walkInBody } from '../validators/queue.js';
import { addWalkIn, authorizeDoctor, callNext, clinicToday, completeConsultation, patientQueueSnapshot, queueSnapshot, setDoctorStatus, startConsultation, updateQueueEntry } from '../services/queue.js';
import { Clinic } from '../models/Clinic.js';
import { Doctor } from '../models/Doctor.js';
import { AppError } from '../utils/errors.js';

export function queueRouter(config: AppConfig) {
  const router = Router();
  router.get('/me/queue', authenticate(config), allowRoles('patient'), validate({ body: emptyBody.optional(), query: patientQueueQuery, params: idParam.omit({ id: true }) }), async (req, res) => res.json(await patientQueueSnapshot(req.principal!.id, res.locals.input.query.appointmentId, config)));
  router.get('/doctors/:doctorId/queue', authenticate(config), allowRoles('doctor', 'receptionist', 'clinic_admin'), validate({ body: emptyBody.optional(), query: queueDateQuery, params: doctorParam }), async (req, res) => {
    const doctor = await authorizeDoctor(req.principal!, res.locals.input.params.doctorId);
    const localDate = res.locals.input.query.date ?? await clinicToday(String(doctor.clinicId));
    res.json(await queueSnapshot(String(doctor._id), localDate, config));
  });
  router.get('/clinics/:clinicId/reception/queue', authenticate(config), allowRoles('receptionist', 'clinic_admin'), validate({ body: emptyBody.optional(), query: receptionQueueQuery, params: clinicParam }), async (req, res) => {
    const clinicId = res.locals.input.params.clinicId;
    if (req.principal!.clinicId !== clinicId) throw new AppError(404, 'NOT_FOUND', 'Clinic not found.');
    const clinic = await Clinic.findById(clinicId);
    if (!clinic) throw new AppError(404, 'NOT_FOUND', 'Clinic not found.');
    const date = res.locals.input.query.date ?? await clinicToday(clinicId);
    const doctors = await Doctor.find({ clinicId, ...(res.locals.input.query.doctorId ? { _id: res.locals.input.query.doctorId } : {}) });
    res.json({ items: await Promise.all(doctors.map(doctor => queueSnapshot(String(doctor._id), date, config))) });
  });
  router.post('/clinics/:clinicId/walk-ins', authenticate(config), allowRoles('receptionist', 'clinic_admin'), validate({ body: walkInBody, query: emptyQuery, params: clinicParam }), async (req, res) => res.status(201).json(await addWalkIn(res.locals.input.params.clinicId, res.locals.input.body.doctorId, res.locals.input.body, req.principal!, config)));
  router.post('/doctors/:doctorId/call-next', authenticate(config), allowRoles('doctor', 'receptionist'), validate({ body: callBody, query: emptyQuery, params: doctorParam }), async (req, res) => res.json(await callNext(res.locals.input.params.doctorId, res.locals.input.body.expectedVersion, req.principal!, config)));
  router.post('/queue-entries/:id/start', authenticate(config), allowRoles('doctor'), validate({ body: emptyBody, query: emptyQuery, params: idParam }), async (req, res) => res.json(await startConsultation(res.locals.input.params.id, req.principal!)));
  router.post('/queue-entries/:id/complete', authenticate(config), allowRoles('doctor'), validate({ body: emptyBody, query: emptyQuery, params: idParam }), async (req, res) => res.json(await completeConsultation(res.locals.input.params.id, req.principal!)));
  for (const [action, schema] of [['priority', priorityBody], ['skip', skipBody], ['reorder', reorderBody], ['no-show', reasonBody], ['cancel', reasonBody]] as const) {
    router.post(`/queue-entries/:id/${action}`, authenticate(config), allowRoles(...(action === 'cancel' ? ['receptionist', 'clinic_admin'] as const : ['receptionist', 'doctor'] as const)), validate({ body: schema, query: emptyQuery, params: idParam }), async (req, res) => res.json(await updateQueueEntry(res.locals.input.params.id, action === 'no-show' ? 'no_show' : action, res.locals.input.body, req.principal!, config)));
  }
  router.patch('/doctors/:doctorId/status', authenticate(config), allowRoles('doctor', 'clinic_admin'), validate({ body: doctorStatusBody, query: emptyQuery, params: doctorParam }), async (req, res) => res.json(await setDoctorStatus(res.locals.input.params.doctorId, req.principal!, res.locals.input.body)));
  return router;
}
