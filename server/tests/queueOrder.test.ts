import { describe, expect, it } from 'vitest';
import { baseCompare, effectiveAt, estimateWait, orderWaiting, type QueueOrderRow } from '../src/services/queueOrder.js';

const date = (minute: number) => new Date(Date.UTC(2026, 11, 2, 10, minute));
const row = (overrides: Partial<QueueOrderRow>): QueueOrderRow => ({ id: 'a', tokenNumber: 1, priority: false, type: 'scheduled', checkedInAt: date(0), scheduledStartAt: date(10), ...overrides });

describe('server queue ordering', () => {
  it('uses scheduled start for on-time check-in, check-in for late arrivals, and check-in for walk-ins', () => {
    expect(effectiveAt(row({ checkedInAt: date(19) }), 10)).toBe(date(10).getTime());
    expect(effectiveAt(row({ checkedInAt: date(21) }), 10)).toBe(date(21).getTime());
    expect(effectiveAt(row({ type: 'walk_in', scheduledStartAt: undefined, checkedInAt: date(5) }), 10)).toBe(date(5).getTime());
  });
  it('puts priority first, then effective time, token and ID', () => {
    const walkIn = row({ id: 'walk', tokenNumber: 2, type: 'walk_in', checkedInAt: date(5), scheduledStartAt: undefined });
    const scheduled = row({ id: 'scheduled', tokenNumber: 1 });
    const priority = row({ id: 'priority', tokenNumber: 3, priority: true, checkedInAt: date(30) });
    expect(orderWaiting([scheduled, priority, walkIn], 10).map(value => value.id)).toEqual(['priority', 'walk', 'scheduled']);
    expect(baseCompare(row({ id: 'b', tokenNumber: 1 }), row({ id: 'a', tokenNumber: 1 }), 10)).toBeGreaterThan(0);
  });
  it('moves an announced-late or skipped patient to the later effective time', () => {
    expect(effectiveAt(row({ lateNoticeMinutes: 15 }), 10)).toBe(date(25).getTime());
    expect(effectiveAt(row({ skipUntil: date(40) }), 10)).toBe(date(40).getTime());
  });
  it('returns a range and counts people ahead, current consultation, delay and break', () => {
    const estimate = estimateWait(2, 15, 7, true, 5, 3, date(0));
    expect(estimate.estimatedMinutes).toBe(45);
    expect(estimate.rangeMinutes).toEqual({ min: 40, max: 50 });
    expect(estimate.label).toBe('about 40–50 min');
  });
});
