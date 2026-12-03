import { describe, expect, it } from 'vitest';
import { compareLocalDates, isLocalDate, localDate, toLocalDate } from './localDate';

describe('isLocalDate', () => {
  it.each(['2026-01-01', '2026-12-31', '2028-02-29', '2000-02-29', '2026-04-30'])(
    'accepts the real date %s',
    (value) => {
      expect(isLocalDate(value)).toBe(true);
    },
  );

  it.each([
    ['2026-02-29', 'not a leap year'],
    ['1900-02-29', 'century, not a leap year'],
    ['2026-04-31', 'April has 30 days'],
    ['2026-13-01', 'month 13'],
    ['2026-00-10', 'month 0'],
    ['2026-01-00', 'day 0'],
    ['2026-1-01', 'unpadded month'],
    ['2026-01-01T00:00', 'has a time'],
    ['', 'empty'],
  ])('rejects %s (%s)', (value) => {
    expect(isLocalDate(value)).toBe(false);
  });

  it('rejects non-strings', () => {
    expect(isLocalDate(20260101)).toBe(false);
    expect(isLocalDate(null)).toBe(false);
  });
});

describe('localDate', () => {
  it('returns a valid date unchanged', () => {
    expect(localDate('2026-12-02')).toBe('2026-12-02');
  });

  it('throws on an invalid date', () => {
    expect(() => localDate('2026-02-30')).toThrow(RangeError);
  });
});

describe('toLocalDate', () => {
  it('uses the local calendar day, not the UTC day', () => {
    // Late in the evening locally: the UTC day may already be tomorrow.
    const lateEvening = new Date(2026, 11, 31, 23, 30);
    expect(toLocalDate(lateEvening)).toBe('2026-12-31');
  });

  it('pads month and day', () => {
    expect(toLocalDate(new Date(2027, 0, 5, 8, 0))).toBe('2027-01-05');
  });

  it('handles a leap day', () => {
    expect(toLocalDate(new Date(2028, 1, 29, 12, 0))).toBe('2028-02-29');
  });

  it('throws on an invalid Date', () => {
    expect(() => toLocalDate(new Date(Number.NaN))).toThrow(RangeError);
  });
});

describe('compareLocalDates', () => {
  it('orders dates chronologically', () => {
    expect(compareLocalDates(localDate('2026-12-31'), localDate('2027-01-01'))).toBeLessThan(0);
    expect(compareLocalDates(localDate('2027-01-01'), localDate('2026-12-31'))).toBeGreaterThan(0);
    expect(compareLocalDates(localDate('2026-06-15'), localDate('2026-06-15'))).toBe(0);
  });
});
