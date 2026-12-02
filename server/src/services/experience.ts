import { DateTime } from 'luxon';
import { Appointment } from '../models/Appointment.js';
import { Clinic } from '../models/Clinic.js';
import { Feedback } from '../models/Feedback.js';
import { Notification } from '../models/Notification.js';
import { Tip } from '../models/Tip.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { notificationMessage, type NotificationKind } from './notification.js';

async function ownUser(id: string) {
  const user = await User.findById(id);
  if (!user || user.role !== 'patient') throw new AppError(404, 'NOT_FOUND', 'Patient not found.');
  return user;
}
async function ownAppointment(patientId: string, id?: string) {
  if (!id) return null;
  const appointment = await Appointment.findOne({ _id: id, patientId });
  if (!appointment) throw new AppError(404, 'NOT_FOUND', 'Appointment not found.');
  return appointment;
}

export async function experienceConfig(patientId: string, appointmentId?: string) {
  const user = await ownUser(patientId);
  const appointment = await ownAppointment(patientId, appointmentId);
  const clinic = appointment ? await Clinic.findById(appointment.clinicId) : null;
  const time = DateTime.now().setZone(clinic?.timezone ?? 'Asia/Kolkata');
  const hour = time.hour;
  const period = hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening';
  const chosen = user.themePreference !== 'auto';
  const themeKey = chosen ? user.themePreference : appointment?.visitCategory === 'pregnancy' ? 'maternity' : 'soft';
  const themeSource = chosen ? 'preference' : appointment?.visitCategory === 'pregnancy' ? 'visit_category' : 'default';
  const context = appointment?.status === 'completed' ? 'after_visit' : appointment?.status === 'checked_in' ? 'waiting' : 'general';
  return { themeKey, themeSource, greeting: `Good ${period}, ${user.name.split(/\s+/)[0]}`, toneVariant: 'warm', tipCategories: [appointment?.visitCategory ?? 'general', context], clinicLocalTime: time.toISO(), suggestedThemeKey: user.gender ? 'soft' : null };
}

export async function relevantTips(patientId: string, context: string, appointmentId?: string) {
  const user = await ownUser(patientId);
  const appointment = await ownAppointment(patientId, appointmentId);
  const categories = [context, ...(appointment ? [appointment.visitCategory] : [])] as Array<InstanceType<typeof Tip>['category']>;
  let rows = await Tip.find({ active: true, language: user.preferredLanguage, category: { $in: categories } }).sort({ sortWeight: -1, _id: 1 }).limit(20);
  if (!rows.length && user.preferredLanguage !== 'en') rows = await Tip.find({ active: true, language: 'en', category: { $in: categories } }).sort({ sortWeight: -1, _id: 1 }).limit(20);
  return { items: rows.map(row => ({ id: String(row._id), text: row.text, category: row.category })), nextCursor: null };
}

export async function listNotifications(patientId: string, limit: number, cursor?: string) {
  const rows = await Notification.find({ userId: patientId, ...(cursor ? { _id: { $lt: cursor } } : {}) }).sort({ _id: -1 }).limit(limit + 1);
  return { items: rows.slice(0, limit).map(row => ({ id: String(row._id), kind: row.kind, message: notificationMessage(row.kind as NotificationKind), createdAt: row.createdAt.toISOString(), readAt: row.readAt?.toISOString() ?? null })), nextCursor: rows.length > limit ? String(rows[limit - 1]!._id) : null };
}

export async function readNotification(patientId: string, id: string) {
  const row = await Notification.findOneAndUpdate({ _id: id, userId: patientId }, { $set: { readAt: new Date() } }, { returnDocument: 'after' });
  if (!row) throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
  return { notification: { id: String(row._id), readAt: row.readAt?.toISOString() } };
}

export async function runningLate(patientId: string, appointmentId: string) {
  const appointment = await Appointment.findOneAndUpdate({ _id: appointmentId, patientId, status: 'booked', lateNoticeAt: null, startAt: { $gt: new Date() } }, { $set: { lateNoticeMinutes: 10, lateNoticeAt: new Date() } }, { returnDocument: 'after' });
  if (!appointment) throw new AppError(409, 'ILLEGAL_TRANSITION', 'Running-late notice is unavailable.');
  return { appointmentId, lateNoticeMinutes: 10, queued: false };
}

export async function createFeedback(patientId: string, appointmentId: string, rating: number) {
  const appointment = await ownAppointment(patientId, appointmentId);
  if (!appointment || appointment.status !== 'completed') throw new AppError(409, 'ILLEGAL_TRANSITION', 'Feedback is available after the visit.');
  try {
    const feedback = await Feedback.create({ appointmentId, patientId, clinicId: appointment.clinicId, rating });
    return { feedback: { id: String(feedback._id), appointmentId, rating } };
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) throw new AppError(409, 'ILLEGAL_TRANSITION', 'Feedback was already submitted.');
    throw error;
  }
}
