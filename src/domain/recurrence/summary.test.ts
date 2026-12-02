import { describe, expect, it } from 'vitest';
import { localDate } from '../model/localDate';
import type { RecurrenceRule } from '../model/recurrence';
import { recurrenceSummary } from './summary';

const d = localDate;
function rule(overrides: Partial<RecurrenceRule>): RecurrenceRule {
  return {
    freq: 'daily',
    interval: 1,
    start: d('2027-03-03'),
    end: { type: 'never' },
    ...overrides,
  };
}

describe('recurrenceSummary (Google-style, D-059)', () => {
  it.each<[Partial<RecurrenceRule>, string]>([
    [{}, 'Daily'],
    [{ interval: 3 }, 'Every 3 days'],
    [{ freq: 'weekly', byWeekday: [5, 1, 3] }, 'Weekly on Mon, Wed, Fri'],
    [{ freq: 'weekly', interval: 2, byWeekday: [2] }, 'Every 2 weeks on Tue'],
    [{ freq: 'weekly', byWeekday: [1, 2, 3, 4, 5] }, 'Weekly on weekdays'],
    [{ freq: 'weekly', byWeekday: [0, 1, 2, 3, 4, 5, 6] }, 'Weekly on all days'],
    [{ freq: 'weekly', byWeekday: [0, 6] }, 'Weekly on Sun, Sat'],
    [{ freq: 'weekly', byWeekday: [0, 6], weekStart: 1 }, 'Weekly on Sat, Sun'],
    [{ freq: 'monthly', monthly: { by: 'dayOfMonth', day: 15 } }, 'Monthly on day 15'],
    [
      { freq: 'monthly', interval: 3, monthly: { by: 'dayOfMonth', day: 1 } },
      'Every 3 months on day 1',
    ],
    [
      { freq: 'monthly', monthly: { by: 'nthWeekday', nth: -1, weekday: 5 } },
      'Monthly on the last Friday',
    ],
    [
      { freq: 'monthly', monthly: { by: 'nthWeekday', nth: 1, weekday: 0 } },
      'Monthly on the first Sunday',
    ],
    [
      { freq: 'monthly', monthly: { by: 'nthWeekday', nth: 2, weekday: 2 } },
      'Monthly on the second Tuesday',
    ],
    [
      { freq: 'monthly', monthly: { by: 'nthWeekday', nth: 3, weekday: 3 } },
      'Monthly on the third Wednesday',
    ],
    [
      { freq: 'monthly', monthly: { by: 'nthWeekday', nth: 4, weekday: 4 } },
      'Monthly on the fourth Thursday',
    ],
    [
      { freq: 'monthly', monthly: { by: 'nthWeekday', nth: 5, weekday: 6 } },
      'Monthly on the fifth Saturday',
    ],
    [{ freq: 'yearly' }, 'Annually on Mar 3'],
    [{ freq: 'yearly', interval: 2, start: d('2028-02-29') }, 'Every 2 years on Feb 29'],
    [{ end: { type: 'until', date: d('2027-06-01') } }, 'Daily, until Jun 1, 2027'],
    [{ interval: 2, end: { type: 'count', count: 10 } }, 'Every 2 days, 10 times'],
    [{ end: { type: 'count', count: 1 } }, 'Daily, once'],
  ])('%o → %s', (overrides, text) => {
    expect(recurrenceSummary(rule(overrides))).toBe(text);
  });
});
