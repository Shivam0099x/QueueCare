import { Schema, model } from 'mongoose';
const schema = new Schema({ queueDayId: { type: Schema.Types.ObjectId, ref: 'QueueDay', required: true }, queueVersion: { type: Number, required: true }, entryId: { type: Schema.Types.ObjectId, ref: 'QueueEntry', required: true }, actorId: { type: Schema.Types.ObjectId, ref: 'User' }, action: { type: String, required: true }, reason: String, before: { type: Schema.Types.Mixed, required: true }, after: { type: Schema.Types.Mixed, required: true }, at: { type: Date, required: true } }, { timestamps: true, collection: 'queueAudits' });
schema.index({ queueDayId: 1, queueVersion: 1 });
schema.index({ entryId: 1, at: -1 });
export const QueueAudit = model('QueueAudit', schema);
