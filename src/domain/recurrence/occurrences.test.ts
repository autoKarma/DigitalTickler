import { describe, expect, it } from 'vitest';
import { daysInMonth, localDate, type LocalDate } from '../model/localDate';
import type { RecurrenceRule, Weekday } from '../model/recurrence';
import { addDays, daysBetween, parts, startOfWeek, weekdayOf } from '../tabs/dates';
import {
  defaultStart,
  nextOccurrence,
  nthWeekdayOfMonth,
  occurrencesBetween,
  occursOn,
} from './occurrences';

const d = localDate;

function rule(overrides: Partial<RecurrenceRule>): RecurrenceRule {
  return {
    freq: 'daily',
    interval: 1,
    start: d('2026-12-02'),
    end: { type: 'never' },
    ...overrides,
  };
}

const between = (r: RecurrenceRule, from: string, to: string) =>
  occurrencesBetween(r, d(from), d(to));

describe('nthWeekdayOfMonth', () => {
  it('finds the nth weekday of a month', () => {
    expect(nthWeekdayOfMonth(2026, 12, 1, 2)).toBe('2026-12-01'); // 1st Tue
    expect(nthWeekdayOfMonth(2026, 12, 2, 0)).toBe('2026-12-13'); // 2nd Sun
    expect(nthWeekdayOfMonth(2026, 12, 5, 4)).toBe('2026-12-31'); // 5th Thu
  });

  it('returns null when there is no 5th', () => {
    expect(nthWeekdayOfMonth(2026, 12, 5, 5)).toBeNull(); // only 4 Fridays
    expect(nthWeekdayOfMonth(2027, 2, 5, 1)).toBeNull();
  });

  it('finds the last weekday', () => {
    expect(nthWeekdayOfMonth(2026, 12, -1, 5)).toBe('2026-12-25');
    expect(nthWeekdayOfMonth(2028, 2, -1, 2)).toBe('2028-02-29');
    expect(nthWeekdayOfMonth(2027, 2, -1, 0)).toBe('2027-02-28');
  });
});

describe('daily', () => {
  it('every day from the start', () => {
    expect(between(rule({}), '2026-11-30', '2026-12-04')).toEqual([
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
  });

  it('every 3 days, across the year end and DST', () => {
    expect(
      between(rule({ interval: 3, start: d('2026-12-28') }), '2026-12-28', '2027-01-06'),
    ).toEqual(['2026-12-28', '2026-12-31', '2027-01-03', '2027-01-06']);
    expect(
      between(rule({ interval: 2, start: d('2026-03-07') }), '2026-03-07', '2026-03-11'),
    ).toEqual(['2026-03-07', '2026-03-09', '2026-03-11']);
  });
});

describe('weekly', () => {
  it('on chosen days', () => {
    const r = rule({ freq: 'weekly', byWeekday: [1, 3, 5] }); // starts Wed 2026-12-02
    expect(between(r, '2026-11-30', '2026-12-09')).toEqual([
      '2026-12-02',
      '2026-12-04',
      '2026-12-07',
      '2026-12-09',
    ]);
  });

  it('every 2 weeks counts weeks from the start week (Sunday start by default)', () => {
    const r = rule({ freq: 'weekly', interval: 2, byWeekday: [2, 6] }); // week of Sun 11-29
    expect(between(r, '2026-12-01', '2026-12-31')).toEqual([
      '2026-12-05', // Sat, week 0 (Tue 12-01 is before the start)
      '2026-12-15',
      '2026-12-19',
      '2026-12-29',
    ]);
  });

  it('honours the rule week start for multi-week intervals', () => {
    // Start Sun 2026-12-06. With weeks starting Monday, that Sunday ends week 0.
    const r = rule({
      freq: 'weekly',
      interval: 2,
      byWeekday: [0, 1],
      start: d('2026-12-06'),
      weekStart: 1,
    });
    expect(between(r, '2026-12-06', '2026-12-21')).toEqual([
      '2026-12-06',
      '2026-12-14',
      '2026-12-20',
    ]);
    const sundayWeeks = { ...r, weekStart: 0 as Weekday };
    expect(between(sundayWeeks, '2026-12-06', '2026-12-21')).toEqual([
      '2026-12-06',
      '2026-12-07',
      '2026-12-20',
      '2026-12-21',
    ]);
  });
});

describe('monthly by date', () => {
  it('on the 15th, first occurrence after the start', () => {
    const r = rule({ freq: 'monthly', monthly: { by: 'dayOfMonth', day: 15 } });
    expect(between(r, '2026-12-01', '2027-02-28')).toEqual([
      '2026-12-15',
      '2027-01-15',
      '2027-02-15',
    ]);
  });

  it('on the 31st uses the last day of shorter months (D-058)', () => {
    const r = rule({
      freq: 'monthly',
      monthly: { by: 'dayOfMonth', day: 31 },
      start: d('2027-01-01'),
    });
    expect(between(r, '2027-01-01', '2027-06-30')).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
      '2027-05-31',
      '2027-06-30',
    ]);
  });

  it('on the 29th: Feb 29 in leap years, Feb 28 otherwise', () => {
    const r = rule({
      freq: 'monthly',
      monthly: { by: 'dayOfMonth', day: 29 },
      start: d('2027-01-01'),
    });
    expect(between(r, '2027-02-01', '2027-03-31')).toEqual(['2027-02-28', '2027-03-29']);
    expect(between(r, '2028-02-01', '2028-02-29')).toEqual(['2028-02-29']);
  });

  it('every 3 months counts from the start month', () => {
    const r = rule({
      freq: 'monthly',
      interval: 3,
      monthly: { by: 'dayOfMonth', day: 1 },
      start: d('2026-11-20'),
    });
    expect(between(r, '2026-11-01', '2027-12-31')).toEqual([
      '2027-02-01',
      '2027-05-01',
      '2027-08-01',
      '2027-11-01',
    ]);
  });
});

describe('monthly by weekday', () => {
  it('on the 2nd Tuesday', () => {
    const r = rule({ freq: 'monthly', monthly: { by: 'nthWeekday', nth: 2, weekday: 2 } });
    expect(between(r, '2026-12-01', '2027-02-28')).toEqual([
      '2026-12-08',
      '2027-01-12',
      '2027-02-09',
    ]);
  });

  it('on the 5th Thursday skips months without one (D-058)', () => {
    const r = rule({ freq: 'monthly', monthly: { by: 'nthWeekday', nth: 5, weekday: 4 } });
    expect(between(r, '2026-12-01', '2027-06-30')).toEqual(['2026-12-31', '2027-04-29']);
  });

  it('on the last Friday', () => {
    const r = rule({ freq: 'monthly', monthly: { by: 'nthWeekday', nth: -1, weekday: 5 } });
    expect(between(r, '2026-12-01', '2027-02-28')).toEqual([
      '2026-12-25',
      '2027-01-29',
      '2027-02-26',
    ]);
  });
});

describe('yearly', () => {
  it('repeats on the start date', () => {
    const r = rule({ freq: 'yearly', start: d('2027-03-03') });
    expect(between(r, '2026-01-01', '2029-12-31')).toEqual([
      '2027-03-03',
      '2028-03-03',
      '2029-03-03',
    ]);
  });

  it('from Feb 29 falls on Feb 28 in other years (D-058)', () => {
    const r = rule({ freq: 'yearly', start: d('2028-02-29') });
    expect(between(r, '2028-01-01', '2032-12-31')).toEqual([
      '2028-02-29',
      '2029-02-28',
      '2030-02-28',
      '2031-02-28',
      '2032-02-29',
    ]);
  });

  it('every 2 years', () => {
    const r = rule({ freq: 'yearly', interval: 2, start: d('2026-12-02') });
    expect(between(r, '2026-01-01', '2031-12-31')).toEqual([
      '2026-12-02',
      '2028-12-02',
      '2030-12-02',
    ]);
  });
});

describe('end conditions', () => {
  it('until is inclusive', () => {
    const r = rule({ end: { type: 'until', date: d('2026-12-04') } });
    expect(between(r, '2026-12-01', '2026-12-31')).toEqual([
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
  });

  it('count stops after N occurrences, counted from the start', () => {
    const r = rule({ freq: 'weekly', byWeekday: [1, 4], end: { type: 'count', count: 3 } });
    expect(between(r, '2026-12-01', '2027-12-31')).toEqual([
      '2026-12-03',
      '2026-12-07',
      '2026-12-10',
    ]);
    expect(between(r, '2026-12-08', '2027-12-31')).toEqual(['2026-12-10']);
    expect(nextOccurrence(r, d('2026-12-10'))).toBeNull();
  });

  it('count skips the missing 5th weekdays rather than counting them', () => {
    const r = rule({
      freq: 'monthly',
      monthly: { by: 'nthWeekday', nth: 5, weekday: 4 },
      end: { type: 'count', count: 2 },
    });
    expect(between(r, '2026-01-01', '2030-01-01')).toEqual(['2026-12-31', '2027-04-29']);
  });
});

describe('nextOccurrence / occursOn', () => {
  const weekly = rule({ freq: 'weekly', byWeekday: [1] }); // Mondays from 2026-12-02

  it('finds the next occurrence strictly after a date by default', () => {
    expect(nextOccurrence(weekly, d('2026-12-07'))).toBe('2026-12-14');
    expect(nextOccurrence(weekly, d('2026-12-07'), { inclusive: true })).toBe('2026-12-07');
    expect(nextOccurrence(weekly, d('2020-01-01'))).toBe('2026-12-07');
  });

  it('jumps far ahead quickly', () => {
    // Every 7 days from Wed 2026-12-02: always a Wednesday, within a week of the date asked.
    const next = nextOccurrence(rule({ interval: 7 }), d('2126-12-01'));
    expect(next).not.toBeNull();
    if (next === null) return;
    expect(weekdayOf(next)).toBe(3);
    expect(daysBetween(d('2126-12-01'), next)).toBeGreaterThan(0);
    expect(daysBetween(d('2126-12-01'), next)).toBeLessThanOrEqual(7);
  });

  it('returns null after until', () => {
    expect(
      nextOccurrence(rule({ end: { type: 'until', date: d('2026-12-05') } }), d('2026-12-05')),
    ).toBeNull();
  });

  it('finds a rare pattern decades away, and stops at until', () => {
    // A 5th Monday in February needs a leap year whose Feb 1 is a Monday: next is 2044.
    const rare = rule({
      freq: 'monthly',
      interval: 12,
      monthly: { by: 'nthWeekday', nth: 5, weekday: 1 },
      start: d('2027-02-01'),
    });
    expect(nextOccurrence(rare, d('2027-01-01'))).toBe('2044-02-29');
    const cut = { ...rare, end: { type: 'until' as const, date: d('2040-01-01') } };
    expect(nextOccurrence(cut, d('2027-01-01'))).toBeNull();
  });

  it('returns null for a pattern that can never occur', () => {
    // Every 24 months from an odd year's February never reaches a leap year.
    const never = rule({
      freq: 'monthly',
      interval: 24,
      monthly: { by: 'nthWeekday', nth: 5, weekday: 1 },
      start: d('2027-02-01'),
    });
    expect(nextOccurrence(never, d('2027-01-01'))).toBeNull();
  });

  it('occursOn checks a single day', () => {
    expect(occursOn(weekly, d('2026-12-14'))).toBe(true);
    expect(occursOn(weekly, d('2026-12-15'))).toBe(false);
    expect(occursOn(weekly, d('2026-11-30'))).toBe(false); // before the start
  });

  it('throws on an invalid rule', () => {
    expect(() => nextOccurrence(rule({ freq: 'weekly', byWeekday: [] }), d('2026-12-01'))).toThrow(
      /weekdayRequired/,
    );
  });
});

describe('defaultStart (WL 7.7.2.5)', () => {
  const today = d('2026-12-02'); // Wednesday

  it('is today for daily and yearly rules', () => {
    expect(defaultStart(rule({ interval: 3 }), today)).toBe('2026-12-02');
    expect(defaultStart(rule({ freq: 'yearly' }), today)).toBe('2026-12-02');
  });

  it('is the next chosen weekday, whatever the interval', () => {
    expect(defaultStart(rule({ freq: 'weekly', byWeekday: [1, 5] }), today)).toBe('2026-12-04');
    expect(defaultStart(rule({ freq: 'weekly', interval: 2, byWeekday: [1] }), today)).toBe(
      '2026-12-07',
    );
    expect(defaultStart(rule({ freq: 'weekly', byWeekday: [3] }), today)).toBe('2026-12-02');
  });

  it('is the next matching day of the month', () => {
    expect(
      defaultStart(rule({ freq: 'monthly', monthly: { by: 'dayOfMonth', day: 1 } }), today),
    ).toBe('2027-01-01');
    expect(
      defaultStart(
        rule({ freq: 'monthly', monthly: { by: 'nthWeekday', nth: -1, weekday: 5 } }),
        today,
      ),
    ).toBe('2026-12-25');
  });
});

describe('cross-check against a day-by-day reference', () => {
  /** Straightforward per-day definition, written independently of the engine. */
  function reference(r: RecurrenceRule, date: LocalDate): boolean {
    if (date < r.start) return false;
    if (r.end.type === 'until' && date > r.end.date) return false;
    const p = parts(date);
    const s = parts(r.start);
    const dim = daysInMonth(p.year, p.month);
    const monthDiff = (p.year - s.year) * 12 + (p.month - s.month);
    switch (r.freq) {
      case 'daily':
        return daysBetween(r.start, date) % r.interval === 0;
      case 'weekly': {
        const ws = r.weekStart ?? 0;
        const weeks = daysBetween(startOfWeek(r.start, ws), startOfWeek(date, ws)) / 7;
        return (r.byWeekday ?? []).includes(weekdayOf(date)) && weeks % r.interval === 0;
      }
      case 'monthly': {
        if (monthDiff % r.interval !== 0 || !r.monthly) return false;
        const m = r.monthly;
        if (m.by === 'dayOfMonth') return p.day === Math.min(m.day, dim);
        if (weekdayOf(date) !== m.weekday) return false;
        return m.nth === -1 ? p.day + 7 > dim : Math.ceil(p.day / 7) === m.nth;
      }
      case 'yearly':
        return (
          (p.year - s.year) % r.interval === 0 &&
          p.month === s.month &&
          p.day === Math.min(s.day, dim)
        );
    }
  }

  const starts = ['2026-12-02', '2027-01-31', '2028-02-29', '2027-06-06'].map(d);
  const rules: RecurrenceRule[] = [];
  for (const start of starts) {
    for (const interval of [1, 2, 3, 5]) {
      const base = { interval, start, end: { type: 'never' as const } };
      rules.push({ ...base, freq: 'daily' });
      rules.push({ ...base, freq: 'yearly' });
      for (const weekStart of [0, 1] as Weekday[]) {
        rules.push({ ...base, freq: 'weekly', byWeekday: [0, 3, 6], weekStart });
        rules.push({ ...base, freq: 'weekly', byWeekday: [2], weekStart });
      }
      for (const day of [1, 15, 29, 30, 31]) {
        rules.push({ ...base, freq: 'monthly', monthly: { by: 'dayOfMonth', day } });
      }
      for (const nth of [1, 3, 5, -1] as const) {
        rules.push({ ...base, freq: 'monthly', monthly: { by: 'nthWeekday', nth, weekday: 4 } });
      }
      rules.push({ ...base, freq: 'daily', end: { type: 'until', date: addDays(start, 100) } });
    }
  }

  it(`agrees for ${String(rules.length)} rules over 5 years`, () => {
    const from = d('2026-11-01');
    const to = d('2031-12-31');
    for (const r of rules) {
      const expected: LocalDate[] = [];
      for (let date = from; date <= to; date = addDays(date, 1)) {
        if (reference(r, date)) expected.push(date);
      }
      const actual = occurrencesBetween(r, from, to);
      if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        throw new Error(`Mismatch for ${JSON.stringify(r)}`);
      }
    }
  }, 30_000);
});
