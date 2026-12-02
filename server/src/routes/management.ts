import { Router } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../config/env.js';
import { authenticate } from '../middleware/auth.js';
import { allowRoles } from '../middleware/rbac.js';
import { validate } from '../middleware/validate.js';
import { emptyBody, emptyQuery, emptyParams } from '../validators/auth.js';
import { appointmentListQuery, clinicCreate, clinicIdParam, clinicPatch, dateParam, doctorCreate, doctorIdParam, doctorPatch, listQuery, overrideBody, slotsQuery, staffCreate, templatesBody } from '../validators/management.js';
import { createDoctor, createStaff, listClinics, listDoctors, listSlots, updateClinic, updateDoctor } from '../services/management.js';
import { editableDoctor, generateSlots, replaceOverride, replaceTemplates } from '../services/availability.js';
import { Clinic } from '../models/Clinic.js';
import { AppError } from '../utils/errors.js';

export function managementRouter(config: AppConfig) {
  const router = Router();
  router.get('/clinics', validate({ body: emptyBody.optional(), query: listQuery, params: emptyParams }), async (_req, res) => res.json(await listClinics(res.locals.input.query.limit, res.locals.input.query.cursor)));
  router.get('/clinics/:clinicId/doctors', validate({ body: emptyBody.optional(), query: listQuery, params: clinicIdParam }), async (_req, res) => res.json(await listDoctors(res.locals.input.params.clinicId, res.locals.input.query.limit, res.locals.input.query.cursor)));
  router.get('/doctors/:doctorId/slots', validate({ body: emptyBody.optional(), query: slotsQuery, params: doctorIdParam }), async (_req, res) => {
    const { from, to } = res.locals.input.query;
    if (to < from || (Date.parse(to) - Date.parse(from)) / 86_400_000 >= 14) throw new AppError(400, 'VALIDATION_ERROR', 'Date range must be at most 14 days.');
    res.json(await listSlots(res.locals.input.params.doctorId, from, to));
  });
  router.post('/clinics', authenticate(config), allowRoles('clinic_admin'), validate({ body: clinicCreate, query: emptyQuery, params: emptyParams }), async (_req, res) => {
    if (config.NODE_ENV === 'production') throw new AppError(403, 'FORBIDDEN', 'Clinic creation is an operator action.');
    const clinic = await Clinic.create(res.locals.input.body);
    res.status(201).json({ clinic: { id: String(clinic._id), name: clinic.name, address: clinic.address, timezone: clinic.timezone, openingHours: clinic.openingHours, active: clinic.active } });
  });
  router.patch('/clinics/:clinicId', authenticate(config), allowRoles('clinic_admin'), validate({ body: clinicPatch, query: emptyQuery, params: clinicIdParam }), async (req, res) => res.json(await updateClinic(res.locals.input.params.clinicId, req.principal!, res.locals.input.body)));
  router.post('/clinics/:clinicId/staff', authenticate(config), allowRoles('clinic_admin'), validate({ body: staffCreate, query: emptyQuery, params: clinicIdParam }), async (req, res) => res.status(201).json(await createStaff(res.locals.input.params.clinicId, req.principal!, res.locals.input.body)));
  router.post('/clinics/:clinicId/doctors', authenticate(config), allowRoles('clinic_admin'), validate({ body: doctorCreate, query: emptyQuery, params: clinicIdParam }), async (req, res) => res.status(201).json(await createDoctor(res.locals.input.params.clinicId, req.principal!, res.locals.input.body)));
  router.patch('/doctors/:doctorId', authenticate(config), allowRoles('clinic_admin', 'doctor'), validate({ body: doctorPatch, query: emptyQuery, params: doctorIdParam }), async (req, res) => res.json(await updateDoctor(res.locals.input.params.doctorId, req.principal!, res.locals.input.body)));
  router.put('/doctors/:doctorId/availability/templates', authenticate(config), allowRoles('clinic_admin', 'doctor'), validate({ body: templatesBody, query: emptyQuery, params: doctorIdParam }), async (req, res) => res.json(await replaceTemplates(res.locals.input.params.doctorId, req.principal!, res.locals.input.body.templates)));
  router.put('/doctors/:doctorId/availability/overrides/:date', authenticate(config), allowRoles('clinic_admin', 'doctor'), validate({ body: overrideBody, query: emptyQuery, params: dateParam }), async (req, res) => res.json(await replaceOverride(res.locals.input.params.doctorId, res.locals.input.params.date, req.principal!, res.locals.input.body)));
  router.post('/doctors/:doctorId/slots/generate', authenticate(config), allowRoles('clinic_admin', 'doctor'), validate({ body: slotsQuery, query: emptyQuery, params: doctorIdParam }), async (req, res) => {
    await editableDoctor(res.locals.input.params.doctorId, req.principal!);
    res.json(await generateSlots(res.locals.input.params.doctorId, res.locals.input.body.from, res.locals.input.body.to, config));
  });
  return router;
}
