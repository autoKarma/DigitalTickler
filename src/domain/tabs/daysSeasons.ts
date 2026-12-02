/**
 * The Days + Seasons mode (WL 4.1, 6; D-005, D-006, D-052–D-055).
 *
 * Front to back: the seven day tabs (pink), Next week, This month, Next month, optional
 * Jan–Dec, the four seasons, Someday (blue), Archive (purple).
 *
 * Which dates each tab stands for, given today (T):
 * - Day tabs roll: each weekday is its next date in T … T+6 (D-054).
 * - Next week: the rest of the next calendar week after the rolling days.
 * - This month: the rest of T's month after next week (may be empty).
 * - Next month: the next calendar month, after next week.
 * - Later, up to the end of the 11th month after T's month (the horizon): its month tab
 *   when month tabs are on, otherwise its season tab (D-055).
 * - Past the horizon: Someday. Past dates: today's day tab.
 * With month tabs on, the season tabs (and the month tabs for this and next month) have
 * no dates: they hold cards filed there by hand.
 */
import type { LocalDate } from '../model/localDate';
import type { Weekday } from '../model/recurrence';
import type { Tab, TabColorId, TabId } from '../model/tab';
import {
  addDays,
  addMonths,
  endOfMonth,
  maxDate,
  parts,
  seasonOf,
  SEASONS,
  startOfMonth,
  startOfWeek,
  weekdayOf,
  type Season,
} from './dates';
import type { DateRange, ModeDefinition, TabSettings } from './modeTypes';

export const DAY_TAB_IDS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
export const MONTH_TAB_IDS = [
  'jan',
  'feb',
  'mar',
  'apr',
  'may',
  'jun',
  'jul',
  'aug',
  'sep',
  'oct',
  'nov',
  'dec',
] as const;
export const SEASON_TAB_IDS = SEASONS;

type DayTabId = (typeof DAY_TAB_IDS)[number];
type MonthTabId = (typeof MONTH_TAB_IDS)[number];

const DAY_LABELS: Record<DayTabId, [label: string, short: string]> = {
  sun: ['Sunday', 'Sun'],
  mon: ['Monday', 'Mon'],
  tue: ['Tuesday', 'Tue'],
  wed: ['Wednesday', 'Wed'],
  thu: ['Thursday', 'Thu'],
  fri: ['Friday', 'Fri'],
  sat: ['Saturday', 'Sat'],
};
const MONTH_LABELS: Record<MonthTabId, string> = {
  jan: 'January',
  feb: 'February',
  mar: 'March',
  apr: 'April',
  may: 'May',
  jun: 'June',
  jul: 'July',
  aug: 'August',
  sep: 'September',
  oct: 'October',
  nov: 'November',
  dec: 'December',
};
const SEASON_LABELS: Record<Season, [label: string, short: string]> = {
  spring: ['Spring', 'Spr'],
  summer: ['Summer', 'Sum'],
  fall: ['Fall', 'Fall'],
  winter: ['Winter', 'Win'],
};

type TabSpec = Omit<Tab, 'order'>;

const spec = (id: TabId, label: string, abbreviation: string, colorId: TabColorId): TabSpec => ({
  id,
  label,
  abbreviation,
  colorId,
});

function tabs(settings: TabSettings): Tab[] {
  const specs: TabSpec[] = [];
  const ws = settings.weekStartsOn;
  for (const id of [...DAY_TAB_IDS.slice(ws), ...DAY_TAB_IDS.slice(0, ws)]) {
    const [label, short] = DAY_LABELS[id];
    specs.push(spec(id, label, short, 'day'));
  }
  specs.push(
    spec('nextWeek', 'Next week', 'NxWk', 'future'),
    spec('thisMonth', 'This month', 'ThisMo', 'future'),
    spec('nextMonth', 'Next month', 'NxMo', 'future'),
  );
  if (settings.showMonthTabs) {
    for (const id of MONTH_TAB_IDS) {
      const label = MONTH_LABELS[id];
      specs.push(spec(id, label, label.slice(0, 3), 'future'));
    }
  }
  for (const season of SEASON_TAB_IDS) {
    const [label, short] = SEASON_LABELS[season];
    specs.push(spec(season, label, short, 'future'));
  }
  specs.push(
    spec('someday', 'Someday', 'Smdy', 'future'),
    spec('archive', 'Archive', 'Arch', 'archive'),
  );
  return specs.map((s, order) => ({ ...s, order }));
}

function monthTabId(month: number): MonthTabId {
  const id = MONTH_TAB_IDS[month - 1];
  if (!id) throw new RangeError(`Invalid month: ${String(month)}`);
  return id;
}

const span = (start: LocalDate, end: LocalDate): DateRange | null =>
  start <= end ? { start, end } : null;

function ranges(today: LocalDate, settings: TabSettings): Map<TabId, DateRange | null> {
  const result = new Map<TabId, DateRange | null>();
  for (const tab of tabs(settings)) result.set(tab.id, null);

  // Rolling day tabs: T … T+6.
  const todayWeekday = weekdayOf(today);
  for (let day = 0; day < 7; day += 1) {
    const date = addDays(today, (day - todayWeekday + 7) % 7);
    result.set(DAY_TAB_IDS[day as Weekday], { start: date, end: date });
  }

  const nextWeekStart = addDays(startOfWeek(today, settings.weekStartsOn), 7);
  const nextWeekEnd = addDays(nextWeekStart, 6);
  result.set('nextWeek', span(maxDate(nextWeekStart, addDays(today, 7)), nextWeekEnd));
  const afterNextWeek = addDays(nextWeekEnd, 1);
  result.set('thisMonth', span(afterNextWeek, endOfMonth(today)));

  const monthStart = startOfMonth(today);
  const nextMonthStart = addMonths(monthStart, 1);
  result.set('nextMonth', span(maxDate(nextMonthStart, afterNextWeek), endOfMonth(nextMonthStart)));

  // Months 2 … 11 after this one go to month or season tabs.
  for (let k = 2; k <= 11; k += 1) {
    const start = addMonths(monthStart, k);
    const { month } = parts(start);
    const id: TabId = settings.showMonthTabs ? monthTabId(month) : seasonOf(month);
    const existing = result.get(id);
    result.set(id, { start: existing?.start ?? start, end: endOfMonth(start) });
  }

  result.set('someday', { start: addDays(endOfMonth(addMonths(monthStart, 11)), 1), end: null });
  return result;
}

export const daysSeasonsMode: ModeDefinition = { id: 'daysSeasons', tabs, ranges };
