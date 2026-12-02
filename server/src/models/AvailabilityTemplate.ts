import { Schema, model } from 'mongoose';
const schema = new Schema({ doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true }, clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true }, dayOfWeek: { type: Number, required: true, min: 0, max: 6 }, startMinute: { type: Number, required: true, min: 0, max: 1439 }, endMinute: { type: Number, required: true, min: 1, max: 1440 }, effectiveFromLocalDate: { type: String, required: true }, effectiveToLocalDate: String, active: { type: Boolean, required: true, default: true } }, { timestamps: true, collection: 'availabilityTemplates' });
schema.index({ doctorId: 1, dayOfWeek: 1, active: 1 });
export const AvailabilityTemplate = model('AvailabilityTemplate', schema);
