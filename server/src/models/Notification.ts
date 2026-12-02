import { Schema, model } from 'mongoose';
const schema = new Schema({ userId: { type: Schema.Types.ObjectId, ref: 'User', required: true }, clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true }, appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' }, kind: { type: String, enum: ['reminder_24h', 'reminder_1h', 'leave_now', 'doctor_delay', 'patient_called', 'post_visit'], required: true }, templateKey: { type: String, required: true }, data: { type: Schema.Types.Mixed, required: true }, readAt: Date, dedupeKey: { type: String, required: true } }, { timestamps: true, collection: 'notifications' });
schema.index({ dedupeKey: 1 }, { unique: true });
schema.index({ userId: 1, createdAt: -1 });
export const Notification = model('Notification', schema);
