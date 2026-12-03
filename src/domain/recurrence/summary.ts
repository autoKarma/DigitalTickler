/** Human-readable recurrence summaries, Google Calendar style (D-059). */
import type { LocalDate } from '../model/localDate';
import type { RecurrenceRule, Weekday } from '../model/recurrence';
import { parts } from '../tabs/dates';

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const LONG_DAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
const ORDINALS = {
  1: 'first',
  2: 'second',
  3: 'third',
  4: 'fourth',
  5: 'fifth',
  [-1]: 'last',
} as const;

function every(interval: number, unit: string, single: string): string {
  return interval === 1 ? single : `Every ${String(interval)} ${unit}s`;
}

function monthDay(date: LocalDate): string {
  const { month, day } = parts(date);
  return `${MONTHS[month - 1] ?? ''} ${String(day)}`;
}

function weekdays(days: readonly Weekday[], weekStart: Weekday): string {
  const set = new Set(days);
  if (set.size === 7) return 'all days';
  if (set.size === 5 && [1, 2, 3, 4, 5].every((wd) => set.has(wd as Weekday))) return 'weekdays';
  return [...set]
    .sort((a, b) => ((a - weekStart + 7) % 7) - ((b - weekStart + 7) % 7))
    .map((wd) => SHORT_DAYS[wd])
    .join(', ');
}

function pattern(rule: RecurrenceRule): string {
  switch (rule.freq) {
    case 'daily':
      return every(rule.interval, 'day', 'Daily');
    case 'weekly':
      return `${every(rule.interval, 'week', 'Weekly')} on ${weekdays(rule.byWeekday ?? [], rule.weekStart ?? 0)}`;
    case 'monthly': {
      const m = rule.monthly;
      const when =
        m?.by === 'nthWeekday'
          ? `the ${ORDINALS[m.nth]} ${LONG_DAYS[m.weekday]}`
          : `day ${String(m?.day)}`;
      return `${every(rule.interval, 'month', 'Monthly')} on ${when}`;
    }
    case 'yearly':
      return `${every(rule.interval, 'year', 'Annually')} on ${monthDay(rule.start)}`;
  }
}

function ending(rule: RecurrenceRule): string {
  const { end } = rule;
  if (end.type === 'until') return `, until ${monthDay(end.date)}, ${String(parts(end.date).year)}`;
  if (end.type === 'count') return end.count === 1 ? ', once' : `, ${String(end.count)} times`;
  return '';
}

export function recurrenceSummary(rule: RecurrenceRule): string {
  return pattern(rule) + ending(rule);
}
