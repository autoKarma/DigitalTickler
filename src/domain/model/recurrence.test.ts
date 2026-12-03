import { describe, expect, it } from 'vitest';
import { localDate } from './localDate';
import { recurrenceProblems, type RecurrenceRule } from './recurrence';

const start = localDate('2026-12-02');

function rule(overrides: Partial<RecurrenceRule> = {}): RecurrenceRule {
  return { freq: 'daily', interval: 1, start, end: { type: 'never' }, ...overrides };
}

function codes(r: RecurrenceRule): string[] {
  return recurrenceProblems(r).map((p) => p.code);
}

describe('recurrenceProblems', () => {
  it('accepts a plain daily rule', () => {
    expect(codes(rule())).toEqual([]);
  });

  it('accepts every N days', () => {
    expect(codes(rule({ interval: 3 }))).toEqual([]);
  });

  it.each([0, -1, 1.5, Number.NaN])('rejects interval %s', (interval) => {
    expect(codes(rule({ interval }))).toEqual(['invalidInterval']);
  });

  it('rejects an invalid start date', () => {
    expect(codes(rule({ start: '2026-02-30' as never }))).toEqual(['invalidStart']);
  });

  describe('weekly', () => {
    it('accepts chosen weekdays', () => {
      expect(codes(rule({ freq: 'weekly', byWeekday: [1, 3, 5] }))).toEqual([]);
    });

    it('requires at least one weekday', () => {
      expect(codes(rule({ freq: 'weekly', byWeekday: [] }))).toEqual(['weekdayRequired']);
      expect(codes(rule({ freq: 'weekly' }))).toEqual(['weekdayRequired']);
    });

    it('rejects out-of-range and repeated weekdays', () => {
      expect(codes(rule({ freq: 'weekly', byWeekday: [7 as never] }))).toEqual(['invalidWeekday']);
      expect(codes(rule({ freq: 'weekly', byWeekday: [2, 2] }))).toEqual(['invalidWeekday']);
    });
  });

  describe('monthly', () => {
    it('accepts by day of month, including the 31st', () => {
      expect(codes(rule({ freq: 'monthly', monthly: { by: 'dayOfMonth', day: 31 } }))).toEqual([]);
    });

    it('accepts the nth or last weekday', () => {
      expect(
        codes(rule({ freq: 'monthly', monthly: { by: 'nthWeekday', nth: 5, weekday: 4 } })),
      ).toEqual([]);
      expect(
        codes(rule({ freq: 'monthly', monthly: { by: 'nthWeekday', nth: -1, weekday: 0 } })),
      ).toEqual([]);
    });

    it('requires a monthly pattern', () => {
      expect(codes(rule({ freq: 'monthly' }))).toEqual(['monthlyPatternRequired']);
    });

    it.each([0, 32, 2.5])('rejects day of month %s', (day) => {
      expect(codes(rule({ freq: 'monthly', monthly: { by: 'dayOfMonth', day } }))).toEqual([
        'invalidMonthlyPattern',
      ]);
    });

    it('rejects nth 0 or 6 and a bad weekday', () => {
      expect(
        codes(
          rule({ freq: 'monthly', monthly: { by: 'nthWeekday', nth: 0 as never, weekday: 1 } }),
        ),
      ).toEqual(['invalidMonthlyPattern']);
      expect(
        codes(
          rule({ freq: 'monthly', monthly: { by: 'nthWeekday', nth: 6 as never, weekday: 1 } }),
        ),
      ).toEqual(['invalidMonthlyPattern']);
      expect(
        codes(
          rule({ freq: 'monthly', monthly: { by: 'nthWeekday', nth: 1, weekday: -1 as never } }),
        ),
      ).toEqual(['invalidMonthlyPattern']);
    });
  });

  it('accepts a week start and rejects an invalid one', () => {
    expect(codes(rule({ freq: 'weekly', byWeekday: [1], weekStart: 1 }))).toEqual([]);
    expect(codes(rule({ weekStart: 9 as never }))).toEqual(['invalidWeekStart']);
  });

  it('accepts a yearly rule (repeats on the start date)', () => {
    expect(codes(rule({ freq: 'yearly' }))).toEqual([]);
  });

  it('rejects an unknown frequency', () => {
    expect(codes(rule({ freq: 'hourly' as never }))).toEqual(['invalidFrequency']);
  });

  describe('end conditions', () => {
    it('accepts until on or after the start', () => {
      expect(codes(rule({ end: { type: 'until', date: start } }))).toEqual([]);
      expect(codes(rule({ end: { type: 'until', date: localDate('2027-06-01') } }))).toEqual([]);
    });

    it('rejects until before the start, or an invalid until date', () => {
      expect(codes(rule({ end: { type: 'until', date: localDate('2026-12-01') } }))).toEqual([
        'untilBeforeStart',
      ]);
      expect(codes(rule({ end: { type: 'until', date: 'soon' as never } }))).toEqual([
        'invalidUntil',
      ]);
    });

    it('accepts a positive whole count and rejects others', () => {
      expect(codes(rule({ end: { type: 'count', count: 10 } }))).toEqual([]);
      expect(codes(rule({ end: { type: 'count', count: 0 } }))).toEqual(['invalidCount']);
      expect(codes(rule({ end: { type: 'count', count: 2.5 } }))).toEqual(['invalidCount']);
    });
  });

  it('reports several problems at once', () => {
    expect(codes(rule({ freq: 'weekly', interval: 0, end: { type: 'count', count: -1 } }))).toEqual(
      ['invalidInterval', 'weekdayRequired', 'invalidCount'],
    );
  });
});
