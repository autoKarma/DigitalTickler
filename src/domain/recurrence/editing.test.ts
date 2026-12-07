import { describe, expect, it } from 'vitest';
import { localDate } from '../model/localDate';
import { recurrenceProblems, type RecurrenceRule } from '../model/recurrence';
import {
  customRule,
  matchingPreset,
  monthlyChoices,
  monthlySchedule,
  weeklySchedule,
  recurrencePresets,
  restartFrom,
  withFrequency,
  type RecurrencePreset,
} from './editing';
import { occursOn } from './occurrences';
import { recurrenceSummary } from './summary';

const d = localDate;
// Thursday, the first Thursday of December 2026.
const today = d('2026-12-03');

describe('recurrencePresets (Google-style quick choices, WL 7.7.2.4)', () => {
  it('offers daily, weekly, monthly, yearly and weekdays, based on today', () => {
    const presets = recurrencePresets(today, 0);
    expect(presets.map((p) => [p.id, recurrenceSummary(p.rule)])).toEqual([
      ['daily', 'Daily'],
      ['weekly', 'Weekly on Thu'],
      ['monthly', 'Monthly on the first Thursday'],
      ['yearly', 'Annually on Dec 3'],
      ['weekdays', 'Weekly on weekdays'],
    ]);
  });

  it('gives valid rules that start on the first day that fits', () => {
    for (const p of recurrencePresets(today, 1)) {
      expect(recurrenceProblems(p.rule)).toEqual([]);
      expect(p.rule.weekStart).toBe(1);
      expect(occursOn(p.rule, p.rule.start)).toBe(true);
    }
    // On a Saturday, "every weekday" starts on Monday.
    const saturday = recurrencePresets(d('2026-12-05'), 0).find((p) => p.id === 'weekdays');
    expect(saturday?.rule.start).toBe('2026-12-07');
  });

  it('uses "last" for a fifth weekday, so the rule never skips a month', () => {
    const monthly = recurrencePresets(d('2026-12-31'), 0).find((p) => p.id === 'monthly');
    expect(monthly && recurrenceSummary(monthly.rule)).toBe('Monthly on the last Thursday');
  });
});

function ruleOf(presets: readonly RecurrencePreset[], id: string): RecurrenceRule {
  const found = presets.find((p) => p.id === id);
  if (!found) throw new Error(`no preset ${id}`);
  return found.rule;
}

describe('matchingPreset', () => {
  const presets = recurrencePresets(today, 0);
  const weekly = ruleOf(presets, 'weekly');

  it('recognizes each preset, even with a later start date', () => {
    for (const p of presets) expect(matchingPreset(p.rule, presets)).toBe(p.id);
    expect(matchingPreset({ ...weekly, start: d('2026-12-17') }, presets)).toBe('weekly');
  });

  it('calls anything else custom', () => {
    expect(matchingPreset(null, presets)).toBe('custom');
    expect(matchingPreset({ ...weekly, interval: 2 }, presets)).toBe('custom');
    expect(matchingPreset({ ...weekly, byWeekday: [1, 4] }, presets)).toBe('custom');
    expect(matchingPreset({ ...weekly, end: { type: 'count', count: 3 } }, presets)).toBe('custom');
    const yearly = ruleOf(presets, 'yearly');
    expect(matchingPreset({ ...yearly, start: d('2027-01-05') }, presets)).toBe('custom');
    const monthly = ruleOf(presets, 'monthly');
    expect(matchingPreset({ ...monthly, monthly: { by: 'dayOfMonth', day: 3 } }, presets)).toBe(
      'custom',
    );
  });

  it('matches weekdays in any order', () => {
    const weekdays = ruleOf(presets, 'weekdays');
    expect(matchingPreset({ ...weekdays, byWeekday: [5, 4, 3, 2, 1] }, presets)).toBe('weekdays');
  });
});

describe('monthlyChoices', () => {
  it.each([
    ['2026-12-03', ['day 3', 'the first Thursday']],
    ['2026-11-26', ['day 26', 'the fourth Thursday', 'the last Thursday']],
    ['2026-12-24', ['day 24', 'the fourth Thursday']],
    ['2026-12-31', ['day 31', 'the last Thursday']],
    ['2026-12-15', ['day 15', 'the third Tuesday']],
  ])('%s → %j', (date, expected) => {
    const labels = monthlyChoices(d(date)).map((m) =>
      recurrenceSummary({
        freq: 'monthly',
        interval: 1,
        monthly: m,
        start: d(date),
        end: { type: 'never' },
      }).replace('Monthly on ', ''),
    );
    expect(labels).toEqual(expected);
  });
});

describe('custom rule editing', () => {
  it('starts Custom… as weekly on today', () => {
    expect(customRule(today, 1)).toEqual({
      freq: 'weekly',
      interval: 1,
      byWeekday: [4],
      weekStart: 1,
      start: today,
      end: { type: 'never' },
    });
  });

  it('fills in sensible parts when the frequency changes, and drops the rest', () => {
    const weekly = customRule(today, 0);
    const monthly = withFrequency({ ...weekly, interval: 2 }, 'monthly');
    expect(monthly).toEqual({
      freq: 'monthly',
      interval: 2,
      weekStart: 0,
      monthly: { by: 'dayOfMonth', day: 3 },
      start: today,
      end: { type: 'never' },
    });
    expect(withFrequency(monthly, 'daily')).toEqual({
      freq: 'daily',
      interval: 2,
      weekStart: 0,
      start: today,
      end: { type: 'never' },
    });
    expect(withFrequency(monthly, 'weekly').byWeekday).toEqual([4]);
    expect(withFrequency(monthly, 'yearly')).not.toHaveProperty('monthly');
    for (const freq of ['daily', 'weekly', 'monthly', 'yearly'] as const) {
      expect(recurrenceProblems(withFrequency(weekly, freq))).toEqual([]);
    }
  });

  it('moves the start to the first day on or after today that fits (WL 7.7.2.5)', () => {
    const tuesdays: RecurrenceRule = { ...customRule(today, 0), byWeekday: [2] };
    expect(restartFrom(tuesdays, today).start).toBe('2026-12-08');
    const never: RecurrenceRule = {
      freq: 'monthly',
      interval: 1,
      monthly: { by: 'nthWeekday', nth: 5, weekday: 4 },
      start: today,
      end: { type: 'until', date: d('2026-12-20') },
    };
    // An unfinished rule keeps its start.
    expect(restartFrom({ ...tuesdays, byWeekday: [] }, d('2026-12-20')).start).toBe(today);
    // No fitting day before the end: keep today rather than failing.
    expect(restartFrom(never, today).start).toBe(today);
  });
});

describe('schedules for Weekly and Monthly cards (D-174)', () => {
  // Monday 7 December 2026.
  const today = localDate('2026-12-07');

  it('every week on the chosen days, from the first of them on or after today', () => {
    expect(weeklySchedule([5, 1, 5], today)).toEqual({
      freq: 'weekly',
      interval: 1,
      byWeekday: [1, 5],
      start: '2026-12-07',
      end: { type: 'never' },
    });
    expect(weeklySchedule([3], today)?.start).toBe('2026-12-09');
  });

  it('no days: no schedule', () => {
    expect(weeklySchedule([], today)).toBeNull();
  });

  it('every month on a date', () => {
    const rule = monthlySchedule({ by: 'dayOfMonth', day: 3 }, today);
    expect(rule).toMatchObject({ freq: 'monthly', interval: 1, start: '2027-01-03' });
    expect(recurrenceSummary(rule)).toMatch(/3/);
  });

  it('every month on the first Friday', () => {
    const rule = monthlySchedule({ by: 'nthWeekday', nth: 1, weekday: 5 }, today);
    // The first Friday of January 2027 is the 1st.
    expect(rule.start).toBe('2027-01-01');
    expect(occursOn(rule, localDate('2027-02-05'))).toBe(true);
  });

  it('the last day of a short month', () => {
    const rule = monthlySchedule({ by: 'dayOfMonth', day: 31 }, localDate('2027-02-01'));
    expect(recurrenceProblems(rule)).toEqual([]);
  });
});
