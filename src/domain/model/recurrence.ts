/**
 * The stored shape of a recurrence rule, modeled on Google Calendar's "Custom" repeat
 * options (WL 7.7.2.4). The engine that computes dates from it is in part 2.3.
 */
import { compareLocalDates, isLocalDate, type LocalDate } from './localDate';
import { hasDuplicates, isWholeNumberAtLeast, problem, type Problem } from './problem';

/** 0 = Sunday … 6 = Saturday (same as `Date.getDay()`). */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export const FREQUENCIES = ['daily', 'weekly', 'monthly', 'yearly'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export type MonthlyPattern =
  /** The same date each month, e.g. the 15th. Short months are handled in 2.3. */
  | { by: 'dayOfMonth'; day: number }
  /** e.g. the 2nd Tuesday (`nth: 2`) or the last Friday (`nth: -1`). */
  | { by: 'nthWeekday'; nth: 1 | 2 | 3 | 4 | 5 | -1; weekday: Weekday };

export type RecurrenceEnd =
  { type: 'never' } | { type: 'until'; date: LocalDate } | { type: 'count'; count: number };

export interface RecurrenceRule {
  freq: Frequency;
  /** Every `interval` days/weeks/months/years. */
  interval: number;
  /** Weekly only: which days. */
  byWeekday?: Weekday[];
  /**
   * First day of the week for "every N weeks" (like iCalendar's WKST), captured from
   * Settings when the rule is made so later setting changes don't shift it. Default Sunday.
   */
  weekStart?: Weekday;
  /** Monthly only. */
  monthly?: MonthlyPattern;
  /** First day the rule applies ("Start on"). Yearly rules repeat on this date. */
  start: LocalDate;
  end: RecurrenceEnd;
}

export type RecurrenceProblemCode =
  | 'invalidFrequency'
  | 'invalidInterval'
  | 'invalidStart'
  | 'weekdayRequired'
  | 'invalidWeekday'
  | 'invalidWeekStart'
  | 'monthlyPatternRequired'
  | 'invalidMonthlyPattern'
  | 'invalidUntil'
  | 'untilBeforeStart'
  | 'invalidCount';

export function isWeekday(value: unknown): value is Weekday {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6;
}

function isValidMonthlyPattern(p: MonthlyPattern): boolean {
  if (p.by === 'dayOfMonth') return Number.isInteger(p.day) && p.day >= 1 && p.day <= 31;
  const nthOk = p.nth === -1 || (Number.isInteger(p.nth) && p.nth >= 1 && p.nth <= 5);
  return nthOk && isWeekday(p.weekday);
}

export function recurrenceProblems(rule: RecurrenceRule): Problem<RecurrenceProblemCode>[] {
  const problems: Problem<RecurrenceProblemCode>[] = [];
  if (!(FREQUENCIES as readonly string[]).includes(rule.freq)) {
    problems.push(problem('invalidFrequency', 'freq'));
  }
  if (!isWholeNumberAtLeast(rule.interval, 1))
    problems.push(problem('invalidInterval', 'interval'));
  const startOk = isLocalDate(rule.start);
  if (!startOk) problems.push(problem('invalidStart', 'start'));

  if (rule.freq === 'weekly') {
    const days = rule.byWeekday ?? [];
    if (days.length === 0) problems.push(problem('weekdayRequired', 'byWeekday'));
    else if (!days.every(isWeekday) || hasDuplicates(days)) {
      problems.push(problem('invalidWeekday', 'byWeekday'));
    }
  }
  if (rule.weekStart !== undefined && !isWeekday(rule.weekStart)) {
    problems.push(problem('invalidWeekStart', 'weekStart'));
  }
  if (rule.freq === 'monthly') {
    if (!rule.monthly) problems.push(problem('monthlyPatternRequired', 'monthly'));
    else if (!isValidMonthlyPattern(rule.monthly)) {
      problems.push(problem('invalidMonthlyPattern', 'monthly'));
    }
  }

  const { end } = rule;
  if (end.type === 'until') {
    if (!isLocalDate(end.date)) problems.push(problem('invalidUntil', 'end'));
    else if (startOk && compareLocalDates(end.date, rule.start) < 0) {
      problems.push(problem('untilBeforeStart', 'end'));
    }
  } else if (end.type === 'count' && !isWholeNumberAtLeast(end.count, 1)) {
    problems.push(problem('invalidCount', 'end'));
  }
  return problems;
}
