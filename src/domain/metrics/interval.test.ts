import { describe, expect, it } from 'vitest';
import { localDate as d } from '../model/localDate';
import type { RecurrenceRule } from '../model/recurrence';
import { autoResetInterval, metricsPeriod, resolveResetInterval } from './interval';

const rule = (r: Partial<RecurrenceRule>): RecurrenceRule => ({
  freq: 'daily',
  interval: 1,
  start: d('2026-01-01'),
  end: { type: 'never' },
  ...r,
});

describe('autoResetInterval (D-089)', () => {
  it('resets daily cards monthly', () => {
    expect(autoResetInterval('daily', null)).toBe('month');
  });

  it.each([
    ['every day', rule({ interval: 1 }), 'month'],
    ['every 6 days', rule({ interval: 6 }), 'month'],
    ['every 7 days (once a week)', rule({ interval: 7 }), 'year'],
    ['every 31 days', rule({ interval: 31 }), 'year'],
    ['every 32 days', rule({ interval: 32 }), 'manual'],
    ['Mon/Wed/Fri', rule({ freq: 'weekly', byWeekday: [1, 3, 5] }), 'month'],
    [
      'Tue/Thu every 2 weeks (once a week on average)',
      rule({ freq: 'weekly', interval: 2, byWeekday: [2, 4] }),
      'year',
    ],
    ['3 days every 2 weeks', rule({ freq: 'weekly', interval: 2, byWeekday: [1, 3, 5] }), 'month'],
    ['weekly', rule({ freq: 'weekly', byWeekday: [6] }), 'year'],
    ['every 4 weeks', rule({ freq: 'weekly', interval: 4, byWeekday: [6] }), 'year'],
    ['every 5 weeks', rule({ freq: 'weekly', interval: 5, byWeekday: [6] }), 'manual'],
    ['monthly', rule({ freq: 'monthly', monthly: { by: 'dayOfMonth', day: 15 } }), 'year'],
    [
      'every 2 months',
      rule({ freq: 'monthly', interval: 2, monthly: { by: 'dayOfMonth', day: 1 } }),
      'manual',
    ],
    ['yearly', rule({ freq: 'yearly' }), 'manual'],
  ] as const)('recurring %s → %s', (_, r, expected) => {
    expect(autoResetInterval('recurring', r)).toBe(expected);
  });

  it('falls back to manual for a recurring card with no rule and for other kinds', () => {
    expect(autoResetInterval('recurring', null)).toBe('manual');
    expect(autoResetInterval('oneTime', null)).toBe('manual');
  });
});

describe('resolveResetInterval', () => {
  it('uses the setting unless it is auto', () => {
    expect(resolveResetInterval('year', 'daily', null)).toBe('year');
    expect(resolveResetInterval('manual', 'daily', null)).toBe('manual');
    expect(resolveResetInterval('auto', 'daily', null)).toBe('month');
  });
});

describe('metricsPeriod', () => {
  it('runs from the 1st to the last day of the month', () => {
    expect(metricsPeriod('month', d('2026-12-04'), null)).toEqual({
      interval: 'month',
      start: d('2026-12-01'),
      end: d('2026-12-31'),
    });
  });

  it('knows leap Februaries', () => {
    expect(metricsPeriod('month', d('2028-02-10'), null).end).toBe(d('2028-02-29'));
    expect(metricsPeriod('month', d('2027-02-10'), null).end).toBe(d('2027-02-28'));
  });

  it('starts a new period on the 1st', () => {
    expect(metricsPeriod('month', d('2027-01-01'), null).start).toBe(d('2027-01-01'));
    expect(metricsPeriod('month', d('2026-12-31'), null).start).toBe(d('2026-12-01'));
  });

  it('runs a year from Jan 1 to Dec 31', () => {
    expect(metricsPeriod('year', d('2026-12-31'), null)).toEqual({
      interval: 'year',
      start: d('2026-01-01'),
      end: d('2026-12-31'),
    });
    expect(metricsPeriod('year', d('2027-01-01'), null).start).toBe(d('2027-01-01'));
  });

  it('has no bounds when reset manually and never reset', () => {
    expect(metricsPeriod('manual', d('2026-12-04'), null)).toEqual({
      interval: 'manual',
      start: null,
      end: null,
    });
  });

  it('starts at a manual reset', () => {
    expect(metricsPeriod('manual', d('2026-12-04'), d('2026-11-20')).start).toBe(d('2026-11-20'));
  });

  it('starts at a reset within the period, but ignores one from an earlier period', () => {
    expect(metricsPeriod('month', d('2026-12-20'), d('2026-12-10')).start).toBe(d('2026-12-10'));
    expect(metricsPeriod('month', d('2026-12-20'), d('2026-11-10')).start).toBe(d('2026-12-01'));
    expect(metricsPeriod('year', d('2026-12-20'), d('2026-03-10')).start).toBe(d('2026-03-10'));
  });
});
