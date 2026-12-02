import { Schema, model } from 'mongoose';
export const activeQueueStatuses = ['waiting', 'called', 'in_consultation'] as const;
const schema = new Schema({
  queueDayId: { type: Schema.Types.ObjectId, ref: 'QueueDay', required: true }, clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true }, doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true }, localDate: { type: String, required: true }, tokenNumber: { type: Number, required: true }, type: { type: String, enum: ['scheduled', 'walk_in'], required: true }, status: { type: String, enum: ['waiting', 'called', 'in_consultation', 'done', 'skipped', 'cancelled', 'no_show'], required: true }, appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' }, patientId: { type: Schema.Types.ObjectId, ref: 'User' }, walkInName: String, walkInPhone: String, checkedInAt: { type: Date, required: true }, priority: { type: Boolean, required: true, default: false }, lateNoticeMinutes: Number, lateNoticeAt: Date, skipUntil: Date, manualRank: Number, calledAt: Date, startedAt: Date, completedAt: Date, actualDurationMinutes: Number, cancelledAt: Date, noShowAt: Date
}, { timestamps: true, collection: 'queueEntries' });
schema.index({ queueDayId: 1, tokenNumber: 1 }, { unique: true });
schema.index({ appointmentId: 1 }, { unique: true, partialFilterExpression: { appointmentId: { $type: 'objectId' } } });
schema.index({ queueDayId: 1, status: 1 });
schema.index({ patientId: 1, status: 1 });
export const QueueEntry = model('QueueEntry', schema);
