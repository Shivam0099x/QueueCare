import { Notification } from '../models/Notification.js';
import type { ClientSession } from 'mongoose';
import { notificationCopy } from '../templates/notifications.js';

export type NotificationKind = keyof typeof notificationCopy;
export async function notifyOnce(input: { userId: unknown; clinicId: unknown; appointmentId?: unknown; kind: NotificationKind; dedupeKey: string; data?: Record<string, unknown> }, session?: ClientSession) {
  return Notification.findOneAndUpdate({ dedupeKey: input.dedupeKey }, { $setOnInsert: { ...input, templateKey: input.kind, data: input.data ?? {} } }, { upsert: true, returnDocument: 'after', ...(session ? { session } : {}) });
}
export function notificationMessage(kind: NotificationKind) { return notificationCopy[kind]; }
