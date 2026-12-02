import { Schema, model } from 'mongoose';
const schema = new Schema({ key: { type: String, required: true }, ownerId: { type: String, required: true }, expiresAt: { type: Date, required: true }, lastSucceededAt: Date }, { timestamps: true, collection: 'jobLeases' });
schema.index({ key: 1 }, { unique: true });
schema.index({ expiresAt: 1 });
export const JobLease = model('JobLease', schema);
