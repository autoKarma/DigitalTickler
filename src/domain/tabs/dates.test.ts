import { describe, expect, it } from 'vitest';
import { localDate as d } from '../model/localDate';
import {
  addDays,
  addMonths,
  daysBetween,
  endOfMonth,
  fromParts,
  maxDate,
  minDate,
  parts,
  seasonOf,
  startOfMonth,
  startOfWeek,
  weekdayOf,
} from './dates';

describe('parts / fromParts', () => {
  it('splits and joins a date', () => {
    expect(parts(d('2028-02-29'))).toEqual({ year: 2028, month: 2, day: 29 });
    expect(fromParts(2027, 1, 5)).toBe('2027-01-05');
  });

  it('rejects an impossible date', () => {
    expect(() => fromParts(2027, 2, 29)).toThrow(RangeError);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-31', 1, '2027-01-01'],
    ['2027-01-01', -1, '2026-12-31'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2027-02-28', 1, '2027-03-01'],
    ['2026-03-07', 1, '2026-03-08'], // US DST starts 2026-03-08
    ['2026-03-08', 1, '2026-03-09'],
    ['2026-10-31', 1, '2026-11-01'], // US DST ends 2026-11-01
    ['2026-12-02', 0, '2026-12-02'],
    ['2026-12-02', 365, '2027-12-02'],
  ])('%s + %i days = %s', (from, n, to) => {
    expect(addDays(d(from), n)).toBe(to);
  });
});

describe('daysBetween', () => {
  it('counts whole days, across DST and leap days', () => {
    expect(daysBetween(d('2026-03-01'), d('2026-03-31'))).toBe(30);
    expect(daysBetween(d('2028-02-01'), d('2028-03-01'))).toBe(29);
    expect(daysBetween(d('2026-12-02'), d('2026-11-30'))).toBe(-2);
  });
});

describe('addMonths', () => {
  it('moves by calendar months, clamping the day to the month length', () => {
    expect(addMonths(d('2026-12-15'), 1)).toBe('2027-01-15');
    expect(addMonths(d('2027-01-31'), 1)).toBe('2027-02-28');
    expect(addMonths(d('2028-01-31'), 1)).toBe('2028-02-29');
    expect(addMonths(d('2026-03-31'), -1)).toBe('2026-02-28');
    expect(addMonths(d('2026-12-02'), 11)).toBe('2027-11-02');
    expect(addMonths(d('2026-01-10'), -13)).toBe('2024-12-10');
  });
});

describe('weekdayOf', () => {
  it('returns 0 for Sunday … 6 for Saturday', () => {
    expect(weekdayOf(d('2026-12-06'))).toBe(0);
    expect(weekdayOf(d('2026-12-02'))).toBe(3);
    expect(weekdayOf(d('2026-12-05'))).toBe(6);
    expect(weekdayOf(d('2028-02-29'))).toBe(2);
  });
});

describe('startOfWeek', () => {
  it('goes back to the configured first day of the week', () => {
    // Wednesday 2026-12-02
    expect(startOfWeek(d('2026-12-02'), 0)).toBe('2026-11-29');
    expect(startOfWeek(d('2026-12-02'), 1)).toBe('2026-11-30');
    expect(startOfWeek(d('2026-12-02'), 3)).toBe('2026-12-02');
    expect(startOfWeek(d('2026-12-02'), 4)).toBe('2026-11-26');
  });

  it('crosses a year boundary', () => {
    expect(startOfWeek(d('2027-01-01'), 0)).toBe('2026-12-27');
  });
});

describe('month bounds', () => {
  it('finds the first and last day of the month', () => {
    expect(startOfMonth(d('2026-12-02'))).toBe('2026-12-01');
    expect(endOfMonth(d('2026-12-02'))).toBe('2026-12-31');
    expect(endOfMonth(d('2028-02-10'))).toBe('2028-02-29');
    expect(endOfMonth(d('2026-04-30'))).toBe('2026-04-30');
  });
});

describe('seasonOf', () => {
  it.each([
    [1, 'winter'],
    [2, 'winter'],
    [3, 'spring'],
    [5, 'spring'],
    [6, 'summer'],
    [8, 'summer'],
    [9, 'fall'],
    [11, 'fall'],
    [12, 'winter'],
  ] as const)('month %i is %s (meteorological, D-006)', (month, season) => {
    expect(seasonOf(month)).toBe(season);
  });
});

describe('minDate / maxDate', () => {
  it('pick the earlier or later date', () => {
    expect(minDate(d('2026-12-31'), d('2027-01-01'))).toBe('2026-12-31');
    expect(maxDate(d('2026-12-31'), d('2027-01-01'))).toBe('2027-01-01');
  });
});
