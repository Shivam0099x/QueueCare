import { Schema, model } from 'mongoose';
const schema = new Schema({ clinicId: { type: Schema.Types.ObjectId, ref: 'Clinic', required: true }, doctorId: { type: Schema.Types.ObjectId, ref: 'Doctor', required: true }, localDate: { type: String, required: true }, nextToken: { type: Number, required: true, default: 0 }, version: { type: Number, required: true, default: 0 }, closedAt: Date, mutationNonce: { type: Number, required: true, default: 0 } }, { timestamps: true, collection: 'queueDays' });
schema.index({ doctorId: 1, localDate: 1 }, { unique: true });
schema.index({ clinicId: 1, localDate: 1 });
export const QueueDay = model('QueueDay', schema);
