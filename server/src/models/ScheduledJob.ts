import { Schema, model } from 'mongoose';
const schema = new Schema({ key: { type: String, required: true }, kind: { type: String, enum: ['slotGeneration', 'reminder', 'leaveNow', 'staleCleanup', 'skipReturn', 'queueHousekeeping', 'outboxDispatch'], required: true }, runAt: { type: Date, required: true }, payload: { type: Schema.Types.Mixed, required: true }, status: { type: String, enum: ['due', 'running', 'succeeded', 'failed', 'cancelled'], required: true }, attempts: { type: Number, required: true, default: 0 }, lastErrorCode: String, completedAt: Date }, { timestamps: true, collection: 'scheduledJobs' });
schema.index({ key: 1 }, { unique: true });
schema.index({ status: 1, runAt: 1 });
export const ScheduledJob = model('ScheduledJob', schema);
