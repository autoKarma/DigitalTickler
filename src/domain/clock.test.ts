import { describe, expect, it } from 'vitest';
import { fixedClock, systemClock } from './clock';

describe('fixedClock', () => {
  it('always returns the instant it was created with', () => {
    const clock = fixedClock(new Date('2026-03-08T09:30:00Z'));
    expect(clock.now().toISOString()).toBe('2026-03-08T09:30:00.000Z');
    expect(clock.now().toISOString()).toBe('2026-03-08T09:30:00.000Z');
  });

  it('accepts an ISO string', () => {
    expect(fixedClock('2028-02-29T00:00:00Z').now().toISOString()).toBe('2028-02-29T00:00:00.000Z');
  });

  it('returns a fresh Date each call so callers cannot mutate the clock', () => {
    const clock = fixedClock('2026-12-31T23:59:59Z');
    clock.now().setFullYear(1999);
    expect(clock.now().toISOString()).toBe('2026-12-31T23:59:59.000Z');
  });

  it('is not affected by later changes to the Date passed in', () => {
    const start = new Date('2026-01-01T00:00:00Z');
    const clock = fixedClock(start);
    start.setFullYear(2030);
    expect(clock.now().getUTCFullYear()).toBe(2026);
  });

  it('can be advanced to simulate time passing', () => {
    const clock = fixedClock('2026-12-31T23:00:00Z');
    clock.advanceBy(2 * 60 * 60 * 1000);
    expect(clock.now().toISOString()).toBe('2027-01-01T01:00:00.000Z');
  });

  it('can be set to a new instant', () => {
    const clock = fixedClock('2026-01-01T00:00:00Z');
    clock.set('2026-06-21T12:00:00Z');
    expect(clock.now().toISOString()).toBe('2026-06-21T12:00:00.000Z');
  });

  it('rejects an invalid date', () => {
    expect(() => fixedClock('not a date')).toThrow(RangeError);
    const clock = fixedClock('2026-01-01T00:00:00Z');
    expect(() => {
      clock.set('nope');
    }).toThrow(RangeError);
  });
});

describe('systemClock', () => {
  it('returns the real current time', () => {
    const before = Date.now();
    const now = systemClock.now().getTime();
    const after = Date.now();
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(after);
  });
});
