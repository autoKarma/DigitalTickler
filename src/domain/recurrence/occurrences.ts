/**
 * The recurrence engine (WL 7.7.2; D-058, D-060). Computes the days a `RecurrenceRule`
 * falls on, using `LocalDate` arithmetic only (no time zones, no DST).
 *
 * Occurrences are pattern matches on or after `start`. Intervals count periods (days,
 * weeks, months, years) from the start's period. Short months: "day 31" falls on the
 * month's last day; a missing 5th weekday skips that month; a yearly Feb 29 falls on
 * Feb 28 in other years.
 */
import { daysInMonth, type LocalDate } from '../model/localDate';
import { recurrenceProblems, type RecurrenceRule, type Weekday } from '../model/recurrence';
import { addDays, daysBetween, fromParts, parts, startOfWeek, weekdayOf } from '../tabs/dates';

/** Periods in a row with no occurrence before giving up (a 5th weekday in one month a year can be decades away). */
const MAX_EMPTY_PERIODS = 600;

/** The nth (1–5) or last (-1) given weekday of a month, or null if there is no such day. */
export function nthWeekdayOfMonth(
  year: number,
  month: number,
  nth: 1 | 2 | 3 | 4 | 5 | -1,
  weekday: Weekday,
): LocalDate | null {
  const dim = daysInMonth(year, month);
  if (nth === -1) {
    const lastWeekday = weekdayOf(fromParts(year, month, dim));
    return fromParts(year, month, dim - ((lastWeekday - weekday + 7) % 7));
  }
  const firstWeekday = weekdayOf(fromParts(year, month, 1));
  const day = 1 + ((weekday - firstWeekday + 7) % 7) + 7 * (nth - 1);
  return day <= dim ? fromParts(year, month, day) : null;
}

const monthIndex = (date: LocalDate) => {
  const { year, month } = parts(date);
  return year * 12 + month - 1;
};

function fromMonthIndex(index: number, day: number): LocalDate {
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return fromParts(year, month, Math.min(day, daysInMonth(year, month)));
}

/** The candidate dates in period `k` (k = 0 is the start's period), in order. */
function datesInPeriod(rule: RecurrenceRule, k: number): LocalDate[] {
  const step = k * rule.interval;
  switch (rule.freq) {
    case 'daily':
      return [addDays(rule.start, step)];
    case 'weekly': {
      const ws = rule.weekStart ?? 0;
      const weekStart = addDays(startOfWeek(rule.start, ws), 7 * step);
      return (rule.byWeekday ?? [])
        .map((wd) => (wd - ws + 7) % 7)
        .sort((a, b) => a - b)
        .map((offset) => addDays(weekStart, offset));
    }
    case 'monthly': {
      const index = monthIndex(rule.start) + step;
      const pattern = rule.monthly;
      if (pattern?.by === 'dayOfMonth') return [fromMonthIndex(index, pattern.day)];
      if (pattern?.by === 'nthWeekday') {
        const date = nthWeekdayOfMonth(
          Math.floor(index / 12),
          (index % 12) + 1,
          pattern.nth,
          pattern.weekday,
        );
        return date ? [date] : [];
      }
      return [];
    }
    case 'yearly': {
      const { year, month, day } = parts(rule.start);
      return [fromMonthIndex((year + step) * 12 + month - 1, day)];
    }
  }
}

/** The first period that can hold dates on or after `from`. */
function firstPeriod(rule: RecurrenceRule, from: LocalDate): number {
  let periods: number;
  switch (rule.freq) {
    case 'daily':
      periods = daysBetween(rule.start, from);
      break;
    case 'weekly': {
      const ws = rule.weekStart ?? 0;
      periods = daysBetween(startOfWeek(rule.start, ws), startOfWeek(from, ws)) / 7;
      break;
    }
    case 'monthly':
      periods = monthIndex(from) - monthIndex(rule.start);
      break;
    case 'yearly':
      periods = parts(from).year - parts(rule.start).year;
      break;
  }
  return Math.max(0, Math.floor(periods / rule.interval));
}

function assertValid(rule: RecurrenceRule): void {
  const problems = recurrenceProblems(rule);
  if (problems.length > 0) {
    throw new RangeError(`Invalid recurrence: ${problems.map((p) => p.code).join(', ')}`);
  }
}

/** Occurrences in order, starting with the first one that can be on or after `from`. */
function* iterate(rule: RecurrenceRule, from: LocalDate): Generator<LocalDate> {
  assertValid(rule);
  const { end } = rule;
  // With a count, every occurrence from the start must be counted, so start at period 0.
  let k = end.type === 'count' ? 0 : firstPeriod(rule, from);
  let emitted = 0;
  let empty = 0;
  while (empty < MAX_EMPTY_PERIODS) {
    const dates = datesInPeriod(rule, k).filter((date) => date >= rule.start);
    empty = dates.length === 0 ? empty + 1 : 0;
    for (const date of dates) {
      if (end.type === 'until' && date > end.date) return;
      if (end.type === 'count' && emitted >= end.count) return;
      emitted += 1;
      yield date;
    }
    k += 1;
  }
}

export interface NextOptions {
  /** Also accept `after` itself. Default false. */
  inclusive?: boolean;
}

/** The first occurrence after `after` (or on it, if inclusive), or null if the rule has ended. */
export function nextOccurrence(
  rule: RecurrenceRule,
  after: LocalDate,
  options: NextOptions = {},
): LocalDate | null {
  for (const date of iterate(rule, after)) {
    if (date > after || (options.inclusive === true && date === after)) return date;
  }
  return null;
}

export function occursOn(rule: RecurrenceRule, date: LocalDate): boolean {
  return nextOccurrence(rule, date, { inclusive: true }) === date;
}

/** All occurrences from `from` to `to`, both inclusive. */
export function occurrencesBetween(
  rule: RecurrenceRule,
  from: LocalDate,
  to: LocalDate,
): LocalDate[] {
  const result: LocalDate[] = [];
  for (const date of iterate(rule, from)) {
    if (date > to) break;
    if (date >= from) result.push(date);
  }
  return result;
}

/**
 * The default "Start on" date (WL 7.7.2.5): the first day on or after today that fits the
 * pattern, ignoring the interval. That day then anchors the interval.
 */
export function defaultStart(rule: RecurrenceRule, today: LocalDate): LocalDate | null {
  return nextOccurrence({ ...rule, interval: 1, start: today, end: { type: 'never' } }, today, {
    inclusive: true,
  });
}
