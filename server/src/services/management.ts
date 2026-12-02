import bcrypt from 'bcrypt';
import { Types } from 'mongoose';
import type { Principal } from '../middleware/auth.js';
import { User } from '../models/User.js';
import { Clinic } from '../models/Clinic.js';
import { Doctor } from '../models/Doctor.js';
import { Slot } from '../models/Slot.js';
import { Appointment } from '../models/Appointment.js';
import { AppError } from '../utils/errors.js';
import { appointmentProjection } from './booking.js';
import { withTransaction } from '../config/db.js';
import type { AppConfig } from '../config/env.js';

const missing = (name: string) => new AppError(404, 'NOT_FOUND', `${name} not found.`);
const conflict = (message: string) => new AppError(409, 'ILLEGAL_TRANSITION', message);
const contactConflict = (error: unknown): never => {
  if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) throw new AppError(409, 'CONTACT_TAKEN', 'That contact is already registered.');
  throw error;
};
const cursorQuery = (cursor?: string) => cursor ? { _id: { $gt: new Types.ObjectId(cursor) } } : {};

export async function listClinics(limit: number, cursor?: string) {
  const rows = await Clinic.find({ active: true, ...cursorQuery(cursor) }).sort({ _id: 1 }).limit(limit + 1);
  return { items: rows.slice(0, limit).map(row => ({ id: String(row._id), name: row.name, address: row.address, timezone: row.timezone, contactPhone: row.contactPhone, openingHours: row.openingHours })), nextCursor: rows.length > limit ? String(rows[limit - 1]!._id) : null };
}
export async function listDoctors(clinicId: string, limit: number, cursor?: string) {
  if (!await Clinic.exists({ _id: clinicId, active: true })) throw missing('Clinic');
  const rows = await Doctor.find({ clinicId, active: true, ...cursorQuery(cursor) }).sort({ _id: 1 }).limit(limit + 1);
  return { items: rows.slice(0, limit).map(row => ({ id: String(row._id), name: row.name, speciality: row.speciality, bio: row.bio, photoUrl: row.photoUrl, defaultDurationMinutes: row.defaultDurationMinutes })), nextCursor: rows.length > limit ? String(rows[limit - 1]!._id) : null };
}
export async function listSlots(doctorId: string, from: string, to: string) {
  if (!await Doctor.exists({ _id: doctorId, active: true })) throw missing('Doctor');
  const rows = await Slot.find({ doctorId, status: 'available', clinicLocalDate: { $gte: from, $lte: to }, startAt: { $gt: new Date() } }).sort({ startAt: 1 });
  return { items: rows.map(row => ({ id: String(row._id), startAt: row.startAt.toISOString(), endAt: row.endAt.toISOString(), status: 'available' })) };
}
export async function updateMe(actor: Principal, patch: Record<string, unknown>) {
  if (actor.role !== 'patient' && Object.keys(patch).some(key => !['name', 'email', 'phone'].includes(key))) throw new AppError(403, 'FORBIDDEN', 'Staff may change only name and contact.');
  const allowed = actor.role === 'patient' ? patch : Object.fromEntries(Object.entries(patch).filter(([key]) => ['name', 'email', 'phone'].includes(key)));
  try {
    const user = await User.findByIdAndUpdate(actor.id, { $set: allowed }, { returnDocument: 'after', runValidators: true });
    if (!user) throw missing('User');
    return { user: { id: String(user._id), name: user.name, role: user.role, email: user.email, phone: user.phone, themePreference: user.themePreference, preferredLanguage: user.preferredLanguage, dateOfBirth: user.dateOfBirth?.toISOString(), gender: user.gender, accessibilityNeeds: user.accessibilityNeeds, travelMinutes: user.travelMinutes } };
  } catch (error) { contactConflict(error); }
}
export async function updateClinic(id: string, actor: Principal, patch: Record<string, unknown>) {
  if (actor.role !== 'clinic_admin' || actor.clinicId !== id) throw missing('Clinic');
  if (patch.timezone && await Slot.exists({ clinicId: id })) throw conflict('Timezone cannot change after slots exist.');
  const clinic = await Clinic.findByIdAndUpdate(id, { $set: patch }, { returnDocument: 'after', runValidators: true });
  if (!clinic) throw missing('Clinic');
  return { clinic: { id, name: clinic.name, address: clinic.address, timezone: clinic.timezone, openingHours: clinic.openingHours, active: clinic.active } };
}
export async function createStaff(clinicId: string, actor: Principal, input: { name: string; email?: string; phone?: string; password: string; role: 'receptionist' | 'doctor' | 'clinic_admin' }) {
  if (actor.role !== 'clinic_admin' || actor.clinicId !== clinicId) throw missing('Clinic');
  try {
    const user = await User.create({ clinicId, role: input.role, name: input.name, email: input.email, phone: input.phone, passwordHash: await bcrypt.hash(input.password, 12) });
    return { user: { id: String(user._id), name: user.name, role: user.role, clinicId } };
  } catch (error) { contactConflict(error); }
}
export async function createDoctor(clinicId: string, actor: Principal, input: { userId: string; name: string; speciality: string; bio?: string; photoUrl?: string; defaultDurationMinutes: number }) {
  if (actor.role !== 'clinic_admin' || actor.clinicId !== clinicId) throw missing('Clinic');
  return withTransaction(async session => {
    const user = await User.findOne({ _id: input.userId, clinicId, role: 'doctor', doctorId: null }).session(session);
    if (!user) throw conflict('Doctor account is unavailable or already linked.');
    const [doctor] = await Doctor.create([{ clinicId, userId: user._id, name: input.name, speciality: input.speciality, bio: input.bio, photoUrl: input.photoUrl, defaultDurationMinutes: input.defaultDurationMinutes }], { session });
    if (!doctor) throw new Error('Doctor insert failed');
    user.doctorId = doctor._id; await user.save({ session });
    return { doctor: { id: String(doctor._id), clinicId, name: doctor.name, speciality: doctor.speciality, defaultDurationMinutes: doctor.defaultDurationMinutes } };
  });
}
export async function createClinic(actor: Principal, config: AppConfig, input: { name: string; address: string; timezone: string; openingHours: { dayOfWeek: number; startMinute: number; endMinute: number }[] }) {
  if (config.NODE_ENV === 'production' || actor.role !== 'clinic_admin') throw new AppError(403, 'FORBIDDEN', 'Clinic creation is an operator action.');
  const clinic = await Clinic.create(input);
  return { clinic: { id: String(clinic._id), name: clinic.name, address: clinic.address, timezone: clinic.timezone, openingHours: clinic.openingHours, active: clinic.active } };
}
export async function updateDoctor(id: string, actor: Principal, patch: Record<string, unknown>) {
  const doctor = await Doctor.findById(id);
  if (!doctor || String(doctor.clinicId) !== actor.clinicId || actor.role === 'doctor' && actor.doctorId !== id || !['doctor', 'clinic_admin'].includes(actor.role)) throw missing('Doctor');
  if (actor.role === 'doctor' && Object.keys(patch).some(key => !['bio', 'photoUrl', 'defaultDurationMinutes'].includes(key))) throw new AppError(403, 'FORBIDDEN', 'Only clinic admins may change that field.');
  if (patch.active === false && await Appointment.exists({ doctorId: id, status: 'booked', startAt: { $gt: new Date() } })) throw conflict('Future bookings prevent deactivation.');
  doctor.set(patch); await doctor.save();
  return { doctor: { id, name: doctor.name, speciality: doctor.speciality, bio: doctor.bio, photoUrl: doctor.photoUrl, defaultDurationMinutes: doctor.defaultDurationMinutes, active: doctor.active } };
}
export async function listAppointments(actor: Principal, filter: { status?: string; from?: string; to?: string; patientId?: string; cursor?: string; limit: number }) {
  const scope = actor.role === 'patient' ? { patientId: actor.id } : actor.role === 'doctor' ? { doctorId: actor.doctorId } : { clinicId: actor.clinicId };
  const query: Record<string, unknown> = { ...scope, ...(filter.status ? { status: filter.status } : {}), ...(filter.patientId && actor.role !== 'patient' ? { patientId: filter.patientId } : {}), ...(filter.from || filter.to ? { clinicLocalDate: { ...(filter.from ? { $gte: filter.from } : {}), ...(filter.to ? { $lte: filter.to } : {}) } } : {}), ...cursorQuery(filter.cursor) };
  const rows = await Appointment.find(query).sort({ _id: 1 }).limit(filter.limit + 1);
  return { items: rows.slice(0, filter.limit).map(row => { const projected = appointmentProjection(row); return actor.role === 'clinic_admin' ? { ...projected, reason: undefined } : projected; }), nextCursor: rows.length > filter.limit ? String(rows[filter.limit - 1]!._id) : null };
}
export async function readAppointment(actor: Principal, id: string) {
  const row = await Appointment.findById(id);
  if (!row || actor.role === 'patient' && String(row.patientId) !== actor.id || actor.role === 'doctor' && String(row.doctorId) !== actor.doctorId || ['receptionist', 'clinic_admin'].includes(actor.role) && String(row.clinicId) !== actor.clinicId) throw missing('Appointment');
  return { appointment: appointmentProjection(row) };
}
