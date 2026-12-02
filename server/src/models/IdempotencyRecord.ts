import { Schema, model } from 'mongoose';

const idempotencySchema = new Schema({
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  scope: { type: String, required: true },
  key: { type: String, required: true },
  requestHash: { type: String, required: true },
  responseStatus: { type: Number, required: true },
  responseBody: { type: Schema.Types.Mixed, required: true },
  expiresAt: { type: Date, required: true }
}, { timestamps: true, collection: 'idempotencyRecords' });

idempotencySchema.index({ actorId: 1, scope: 1, key: 1 }, { unique: true });
idempotencySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const IdempotencyRecord = model('IdempotencyRecord', idempotencySchema);
