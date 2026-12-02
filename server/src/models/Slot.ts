import { Schema, model } from 'mongoose';

export const slotStatuses = ['available', 'held', 'booked', 'blocked'] as const;

const slotSchema = new Schema({
  clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
  doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true },
  startAt: { type: Date, required: true },
  endAt: { type: Date, required: true },
  clinicLocalDate: { type: String, required: true },
  status: { type: String, enum: slotStatuses, required: true, default: 'available' },
  appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment' },
  holdExpiresAt: Date,
  generationKey: { type: String, required: true }
}, { timestamps: true, collection: 'slots' });

slotSchema.index({ doctorId: 1, startAt: 1 }, { unique: true, name: 'slots_doctor_start_unique' });
slotSchema.index({ doctorId: 1, clinicLocalDate: 1, status: 1, startAt: 1 });
slotSchema.index({ status: 1, holdExpiresAt: 1 });
slotSchema.pre('validate', function () {
  if (this.endAt && this.startAt && this.endAt <= this.startAt) this.invalidate('endAt', 'End must be after start');
  if (this.status === 'booked' && !this.appointmentId) this.invalidate('appointmentId', 'Booked slot requires appointment');
  if (this.status !== 'booked' && this.appointmentId) this.invalidate('appointmentId', 'Only booked slot may reference appointment');
});

export const Slot = model('Slot', slotSchema);
