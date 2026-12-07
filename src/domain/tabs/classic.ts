/**
 * The Classic tickler mode (WL 4.2; D-172).
 *
 * Front to back: day tabs 1–31 (pink), the twelve month tabs Jan–Dec, Someday (blue),
 * Archive (purple). The month tabs are always shown here (`showMonthTabs` is ignored).
 *
 * Which dates each tab stands for, given today (T), like a paper tickler:
 * - Day tabs roll over one month: tab N is the next day-of-month N from T on, up to the day
 *   before T's day-of-month comes round again next month. Today's tab and the tabs after it
 *   are this month; tabs for earlier days are next month. A tab whose day doesn't exist in
 *   its month (31 in a 30-day month, 29–31 in February) has no date.
 * - The rest of next month: its month tab.
 * - Months 2 … 12 after T's month: their month tabs (so T's own month tab is next year's).
 * - Past that: Someday. Past dates: today's tab.
 */
import { daysInMonth, type LocalDate } from '../model/localDate';
import type { Tab, TabId } from '../model/tab';
import { addDays, addMonths, endOfMonth, fromParts, parts, startOfMonth } from './dates';
import { MONTH_TAB_IDS } from './daysSeasons';
import type { DateRange, ModeDefinition } from './modeTypes';

export const DAY_OF_MONTH_TAB_IDS = Array.from({ length: 31 }, (_, i) => `d${String(i + 1)}`);

const MONTH_LABELS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** The day-of-month tab id for a day 1–31, e.g. `d7`. */
export function dayOfMonthTabId(day: number): TabId {
  return `d${String(day)}`;
}

/** The day 1–31 a Classic day tab stands for, or null for any other tab. */
export function dayOfMonthOf(tabId: TabId): number | null {
  const match = /^d([1-9]|[12]\d|3[01])$/.exec(tabId);
  return match ? Number(match[1]) : null;
}

/**
 * The first date on or after `today` whose day of the month is `day` (1–31): what filing
 * behind a Classic day tab means. A tab with no date this time round (31 in a 30-day month)
 * gives the next month that has the day.
 */
export function nextDateWithDay(today: LocalDate, day: number): LocalDate {
  let month = startOfMonth(today);
  for (;;) {
    const { year, month: m } = parts(month);
    if (day <= daysInMonth(year, m)) {
      const date = fromParts(year, m, day);
      if (date >= today) return date;
    }
    month = addMonths(month, 1);
  }
}

function tabs(): Tab[] {
  const specs: Omit<Tab, 'order'>[] = [
    ...DAY_OF_MONTH_TAB_IDS.map((id, i) => {
      const label = String(i + 1);
      return { id, label, abbreviation: label, colorId: 'day' as const };
    }),
    ...MONTH_TAB_IDS.map((id, i) => {
      const label = MONTH_LABELS[i] ?? id;
      return { id, label, abbreviation: label.slice(0, 3), colorId: 'future' as const };
    }),
    { id: 'someday', label: 'Someday', abbreviation: 'Smdy', colorId: 'future' },
    { id: 'archive', label: 'Archive', abbreviation: 'Arch', colorId: 'archive' },
  ];
  return specs.map((s, order) => ({ ...s, order }));
}

/** The last day the day tabs stand for: the day before T's day-of-month next month. */
export function dayTabsEnd(today: LocalDate): LocalDate {
  const { day } = parts(today);
  const next = addMonths(startOfMonth(today), 1);
  const { year, month } = parts(next);
  return day <= daysInMonth(year, month)
    ? addDays(fromParts(year, month, day), -1)
    : endOfMonth(next);
}

function ranges(today: LocalDate): Map<TabId, DateRange | null> {
  const result = new Map<TabId, DateRange | null>();
  for (const tab of tabs()) result.set(tab.id, null);

  const last = dayTabsEnd(today);
  for (let date = today; date <= last; date = addDays(date, 1)) {
    result.set(dayOfMonthTabId(parts(date).day), { start: date, end: date });
  }

  const monthStart = startOfMonth(today);
  const nextMonthStart = addMonths(monthStart, 1);
  const nextMonthEnd = endOfMonth(nextMonthStart);
  const rest = addDays(last, 1);
  if (rest <= nextMonthEnd) {
    result.set(MONTH_TAB_IDS[parts(nextMonthStart).month - 1] as TabId, {
      start: rest,
      end: nextMonthEnd,
    });
  }
  for (let k = 2; k <= 12; k += 1) {
    const start = addMonths(monthStart, k);
    result.set(MONTH_TAB_IDS[parts(start).month - 1] as TabId, {
      start,
      end: endOfMonth(start),
    });
  }
  result.set('someday', { start: addMonths(monthStart, 13), end: null });
  return result;
}

export const classicMode: ModeDefinition = { id: 'classic', tabs, ranges };
