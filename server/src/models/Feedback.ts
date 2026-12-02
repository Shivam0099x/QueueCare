import { Schema, model } from 'mongoose';
const schema = new Schema({ appointmentId: { type: Schema.Types.ObjectId, ref: 'Appointment', required: true }, patientId: { type: Schema.Types.ObjectId, ref: 'User', required: true }, clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true }, rating: { type: Number, enum: [1, 2, 3, 4, 5], required: true } }, { timestamps: true, collection: 'feedback' });
schema.index({ appointmentId: 1 }, { unique: true });
schema.index({ clinicId: 1, createdAt: -1 });
export const Feedback = model('Feedback', schema);
