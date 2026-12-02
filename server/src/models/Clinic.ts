import { Schema, model } from 'mongoose';

const clinicSchema = new Schema({
  name: { type: String, required: true, trim: true },
  address: { type: String, required: true },
  timezone: { type: String, required: true, default: 'Asia/Kolkata' },
  openingHours: { type: [{ dayOfWeek: Number, startMinute: Number, endMinute: Number }], required: true, default: [] },
  contactPhone: String,
  contactEmail: String,
  active: { type: Boolean, required: true, default: true }
}, { timestamps: true, collection: 'clinics' });

clinicSchema.index({ active: 1, name: 1 });
export const Clinic = model('Clinic', clinicSchema);
