import { Schema, model } from 'mongoose';

const doctorSchema = new Schema({
  clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  name: { type: String, required: true },
  speciality: { type: String, required: true },
  bio: String,
  photoUrl: String,
  defaultDurationMinutes: { type: Number, required: true, min: 5, max: 120 },
  active: { type: Boolean, required: true, default: true },
  delayMinutes: { type: Number, required: true, default: 0 },
  breakUntil: Date
}, { timestamps: true, collection: 'doctors' });

doctorSchema.index({ userId: 1 }, { unique: true });
doctorSchema.index({ clinicId: 1, active: 1, name: 1 });
export const Doctor = model('Doctor', doctorSchema);
