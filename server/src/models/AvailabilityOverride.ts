import { Schema, model } from 'mongoose';
const schema = new Schema({ doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true }, clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true }, localDate: { type: String, required: true }, kind: { type: String, enum: ['closed', 'extra_hours'], required: true }, intervals: { type: [{ startMinute: Number, endMinute: Number }], required: true }, reason: String }, { timestamps: true, collection: 'availabilityOverrides' });
schema.index({ doctorId: 1, localDate: 1 }, { unique: true });
export const AvailabilityOverride = model('AvailabilityOverride', schema);
