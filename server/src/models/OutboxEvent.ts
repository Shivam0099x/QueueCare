import { Schema, model } from 'mongoose';
const schema = new Schema({ eventKey: { type: String, required: true }, aggregate: { type: String, enum: ['queue', 'appointment', 'notification'], required: true }, aggregateId: { type: Schema.Types.ObjectId, required: true }, version: Number, kind: { type: String, required: true }, payload: { type: Schema.Types.Mixed, required: true }, deliveredAt: Date, attempts: { type: Number, required: true, default: 0 }, nextAttemptAt: { type: Date, required: true, default: Date.now } }, { timestamps: true, collection: 'outboxEvents' });
schema.index({ eventKey: 1 }, { unique: true });
schema.index({ deliveredAt: 1, nextAttemptAt: 1 });
schema.index({ aggregate: 1, aggregateId: 1, version: 1 });
export const OutboxEvent = model('OutboxEvent', schema);
