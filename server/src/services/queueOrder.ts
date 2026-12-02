export interface QueueOrderRow {
  id: string;
  tokenNumber: number;
  priority: boolean;
  type: 'scheduled' | 'walk_in';
  checkedInAt: Date;
  scheduledStartAt?: Date;
  lateNoticeMinutes?: number | null;
  skipUntil?: Date | null;
  manualRank?: number | null;
}

export function effectiveAt(row: QueueOrderRow, graceMinutes: number): number {
  let value = row.checkedInAt.getTime();
  if (row.type === 'scheduled' && row.scheduledStartAt) {
    const start = row.scheduledStartAt.getTime();
    value = value <= start + graceMinutes * 60_000 ? start : value;
    if (row.lateNoticeMinutes) value = Math.max(value, start + row.lateNoticeMinutes * 60_000);
  }
  if (row.skipUntil) value = Math.max(value, row.skipUntil.getTime());
  return value;
}

export function baseCompare(a: QueueOrderRow, b: QueueOrderRow, graceMinutes: number): number {
  if (a.priority !== b.priority) return a.priority ? -1 : 1;
  return effectiveAt(a, graceMinutes) - effectiveAt(b, graceMinutes) || a.tokenNumber - b.tokenNumber || a.id.localeCompare(b.id);
}

export function orderWaiting<T extends QueueOrderRow>(rows: T[], graceMinutes: number): T[] {
  return [...rows].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority ? -1 : 1;
    if (a.manualRank != null && b.manualRank != null) return a.manualRank - b.manualRank || a.tokenNumber - b.tokenNumber;
    return baseCompare(a, b, graceMinutes);
  });
}

export function estimateWait(position: number, averageDurationMinutes: number, currentRemainingMinutes: number, calledAhead: boolean, delayMinutes: number, breakMinutes: number, asOf = new Date()) {
  const average = Math.max(5, Math.min(120, Math.round(averageDurationMinutes)));
  const estimatedMinutes = Math.ceil(Math.max(0, currentRemainingMinutes) + (position - 1 + Number(calledAhead)) * average + Math.max(0, delayMinutes) + Math.max(0, breakMinutes));
  const min = Math.max(0, 5 * Math.floor((estimatedMinutes - 5) / 5));
  const max = 5 * Math.ceil((estimatedMinutes + 5) / 5);
  return { averageDurationMinutes: average, estimatedMinutes, rangeMinutes: { min, max }, label: estimatedMinutes < 5 ? 'now' : `about ${min}–${max} min`, asOf: asOf.toISOString(), calculationVersion: 1 };
}
