import { describe, expect, it } from 'vitest';
import { localInstant } from '../src/services/availability.js';

describe('clinic local time conversion', () => {
  it('skips a nonexistent spring DST time and keeps a valid time', () => {
    expect(localInstant('2027-03-14', 2 * 60 + 30, 'America/New_York')).toBeNull();
    expect(localInstant('2027-03-14', 3 * 60 + 30, 'America/New_York')?.toISOString()).toBe('2027-03-14T07:30:00.000Z');
  });
  it('treats minute 1440 as the next local midnight', () => {
    expect(localInstant('2027-03-14', 1440, 'America/New_York')?.toISOString()).toBe('2027-03-15T04:00:00.000Z');
  });
});
