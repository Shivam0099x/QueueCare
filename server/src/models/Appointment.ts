import { Schema, model } from 'mongoose';

export const activeAppointmentStatuses = ['booked', 'checked_in', 'in_consultation'] as const;
export const appointmentStatuses = [...activeAppointmentStatuses, 'completed', 'cancelled', 'no_show'] as const;
export const visitCategories = ['general', 'pregnancy', 'child', 'follow_up', 'other'] as const;

const appointmentSchema = new Schema({
  clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
  doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
  patientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  slotId: { type: Schema.Types.ObjectId, ref: 'Slot', required: true },
  clinicLocalDate: { type: String, required: true },
  startAt: { type: Date, required: true },
  endAt: { type: Date, required: true },
  status: { type: String, enum: appointmentStatuses, required: true },
  visitCategory: { type: String, enum: visitCategories, required: true, default: 'general' },
  reason: { type: String, maxlength: 250 },
  lateNoticeMinutes: Number,
  lateNoticeAt: Date,
  checkedInAt: Date,
  startedAt: Date,
  completedAt: Date,
  cancelledAt: Date,
  noShowAt: Date,
  rescheduleHistory: { type: [{ fromSlotId: Schema.Types.ObjectId, toSlotId: Schema.Types.ObjectId, at: Date, actorId: Schema.Types.ObjectId }], default: [] },
  queueEntryId: { type: Schema.Types.ObjectId, ref: 'QueueEntry' }
}, { timestamps: true, collection: 'appointments' });

const activeFilter = { status: { $in: [...activeAppointmentStatuses] } };
appointmentSchema.index({ slotId: 1 }, { unique: true, name: 'appointments_active_slot_unique', partialFilterExpression: activeFilter });
appointmentSchema.index({ patientId: 1, doctorId: 1, clinicLocalDate: 1 }, { unique: true, name: 'appointments_patient_doctor_day_unique', partialFilterExpression: activeFilter });
appointmentSchema.index({ patientId: 1, startAt: -1 });
appointmentSchema.index({ doctorId: 1, clinicLocalDate: 1, status: 1 });

export const Appointment = model('Appointment', appointmentSchema);
