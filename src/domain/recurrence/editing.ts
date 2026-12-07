/**
 * Building a repeat schedule in the card editor (WL 7.7.2.4–5; part 3.3): Google-style
 * quick choices based on today, plus helpers for the "Custom…" form.
 */
import type { LocalDate } from '../model/localDate';
import {
  recurrenceProblems,
  type Frequency,
  type MonthlyPattern,
  type RecurrenceRule,
  type Weekday,
} from '../model/recurrence';
import { daysInMonth } from '../model/localDate';
import { parts, weekdayOf } from '../tabs/dates';
import { defaultStart } from './occurrences';

export type PresetId = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'weekdays';

export interface RecurrencePreset {
  id: PresetId;
  rule: RecurrenceRule;
}

const NEVER = { type: 'never' } as const;

/** The day-of-month and "nth weekday" patterns that fit `date` (Google's monthly options). */
export function monthlyChoices(date: LocalDate): MonthlyPattern[] {
  const { year, month, day } = parts(date);
  const weekday = weekdayOf(date);
  const nth = Math.ceil(day / 7);
  const choices: MonthlyPattern[] = [{ by: 'dayOfMonth', day }];
  if (nth <= 4) choices.push({ by: 'nthWeekday', nth: nth as 1 | 2 | 3 | 4, weekday });
  if (day + 7 > daysInMonth(year, month)) choices.push({ by: 'nthWeekday', nth: -1, weekday });
  return choices;
}

/** The quick choices, in Google Calendar's order. Each starts on the first day that fits. */
export function recurrencePresets(today: LocalDate, weekStart: Weekday): RecurrencePreset[] {
  const base = { interval: 1, weekStart, start: today, end: NEVER };
  const nthWeekday = monthlyChoices(today).find((m) => m.by === 'nthWeekday');
  const presets: RecurrencePreset[] = [
    { id: 'daily', rule: { ...base, freq: 'daily' } },
    { id: 'weekly', rule: { ...base, freq: 'weekly', byWeekday: [weekdayOf(today)] } },
    {
      id: 'monthly',
      rule: { ...base, freq: 'monthly', ...(nthWeekday && { monthly: nthWeekday }) },
    },
    { id: 'yearly', rule: { ...base, freq: 'yearly' } },
    { id: 'weekdays', rule: { ...base, freq: 'weekly', byWeekday: [1, 2, 3, 4, 5] } },
  ];
  return presets.map((p) => ({ ...p, rule: restartFrom(p.rule, today) }));
}

function samePattern(a: RecurrenceRule, b: RecurrenceRule): boolean {
  const days = (r: RecurrenceRule) => [...(r.byWeekday ?? [])].sort().join();
  const monthDay = (r: RecurrenceRule) => r.start.slice(5);
  return (
    a.freq === b.freq &&
    a.interval === b.interval &&
    a.end.type === 'never' &&
    b.end.type === 'never' &&
    days(a) === days(b) &&
    JSON.stringify(a.monthly ?? null) === JSON.stringify(b.monthly ?? null) &&
    (a.freq !== 'yearly' || monthDay(a) === monthDay(b))
  );
}

/** Which quick choice a rule is, ignoring its start date (except for yearly), or custom. */
export function matchingPreset(
  rule: RecurrenceRule | null,
  presets: readonly RecurrencePreset[],
): PresetId | 'custom' {
  if (!rule) return 'custom';
  return presets.find((p) => samePattern(p.rule, rule))?.id ?? 'custom';
}

/** The rule "Custom…" opens with: weekly on today's weekday. */
export function customRule(today: LocalDate, weekStart: Weekday): RecurrenceRule {
  return {
    freq: 'weekly',
    interval: 1,
    byWeekday: [weekdayOf(today)],
    weekStart,
    start: today,
    end: NEVER,
  };
}

/** Changes the frequency, filling in the weekday or monthly pattern from the start date. */
export function withFrequency(rule: RecurrenceRule, freq: Frequency): RecurrenceRule {
  const next: RecurrenceRule = { ...rule, freq };
  delete next.byWeekday;
  delete next.monthly;
  if (freq === 'weekly') next.byWeekday = rule.byWeekday ?? [weekdayOf(rule.start)];
  if (freq === 'monthly')
    next.monthly = rule.monthly ?? { by: 'dayOfMonth', day: parts(rule.start).day };
  return next;
}

/**
 * Moves the start to the first day on or after today that fits the pattern ("Start on"
 * default, WL 7.7.2.5). If no such day comes before the rule's end date, keeps today.
 */
export function restartFrom(rule: RecurrenceRule, today: LocalDate): RecurrenceRule {
  // An unfinished rule (e.g. no weekdays picked yet) keeps its start until it is complete.
  if (recurrenceProblems({ ...rule, start: today }).length > 0) return rule;
  const start = defaultStart(rule, today);
  const fits = start !== null && (rule.end.type !== 'until' || start <= rule.end.date);
  return { ...rule, start: fits ? start : today };
}

/**
 * An optional schedule for a Weekly card (Daily / Weekly / Monthly, D-174): every week on
 * these days, from the first of them on or after today. No days: no schedule.
 */
export function weeklySchedule(days: readonly Weekday[], today: LocalDate): RecurrenceRule | null {
  if (days.length === 0) return null;
  const rule: RecurrenceRule = {
    freq: 'weekly',
    interval: 1,
    byWeekday: [...new Set(days)].sort((a, b) => a - b),
    start: today,
    end: { type: 'never' },
  };
  return restartFrom(rule, today);
}

/** An optional schedule for a Monthly card: every month on a date or a weekday (D-174). */
export function monthlySchedule(pattern: MonthlyPattern, today: LocalDate): RecurrenceRule {
  const rule: RecurrenceRule = {
    freq: 'monthly',
    interval: 1,
    monthly: pattern,
    start: today,
    end: { type: 'never' },
  };
  return restartFrom(rule, today);
}
