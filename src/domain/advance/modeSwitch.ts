/**
 * Switching the card box layout (part 10.3, D-176; WL 4 "crossover later").
 *
 * Dated cards need nothing: every layout places them by their date. An undated card behind
 * a tab the new layout doesn't have keeps the time it stood for (`modeSwitchTarget`): Next
 * week becomes Weekly or the day a week from today, a season becomes the month it starts,
 * and so on. Leaving Daily / Weekly / Monthly, a Weekly or Monthly card with no set day
 * repeats on the last day of the week or of the month (as the zone review does, D-164); one
 * with a set day keeps it. Someday and Archive are in every layout.
 */
import type { Card } from '../model/card';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { RecurrenceRule, Weekday } from '../model/recurrence';
import type { ModeId, TabId } from '../model/tab';
import { isFrequencyTab, type FrequencyTabId } from '../tabs/broad';
import { MONTH_TAB_IDS } from '../tabs/daysSeasons';
import {
  addDays,
  addMonths,
  endOfMonth,
  fromParts,
  parts,
  SEASONS,
  startOfMonth,
  startOfWeek,
  weekdayOf,
  type Season,
} from '../tabs/dates';
import type { TabSettings } from '../tabs/engine';
import type { FileTarget } from './actions';

/** Where a moved card ends up: a tab, a date, or (no set day before) a schedule. */
export type ModeSwitchTo = FileTarget | { repeats: RecurrenceRule };

export interface ModeSwitchMove {
  before: Card;
  after: Card;
}

export interface ModeSwitchGroup {
  /** The tab the cards were behind. */
  from: TabId;
  to: ModeSwitchTo;
  /** The cards as they will be. */
  cards: Card[];
}

export interface ModeSwitchPlan {
  moves: ModeSwitchMove[];
  /** The moves by where they come from and go, in the order first met. */
  groups: ModeSwitchGroup[];
  /** Active cards that stay where they are. */
  stay: number;
}

const SEASON_MONTHS: Record<Season, readonly number[]> = {
  spring: [3, 4, 5],
  summer: [6, 7, 8],
  fall: [9, 10, 11],
  winter: [12, 1, 2],
};

const isSeason = (tabId: TabId): tabId is Season => (SEASONS as readonly string[]).includes(tabId);
const monthOf = (tabId: TabId) => (MONTH_TAB_IDS as readonly string[]).indexOf(tabId) + 1;

/** The next first-of-the-month of `month` (1–12) after today. */
function nextMonthStart(month: number, today: LocalDate): LocalDate {
  const { year } = parts(today);
  const thisYear = fromParts(year, month, 1);
  return thisYear > today ? thisYear : fromParts(year + 1, month, 1);
}

/** The first of the season's months to start after today. */
function seasonStart(season: Season, today: LocalDate): LocalDate {
  const starts = SEASON_MONTHS[season].map((month) => nextMonthStart(month, today));
  return starts.reduce((a, b) => (a < b ? a : b));
}

const monthTab = (date: LocalDate): TabId => MONTH_TAB_IDS[parts(date).month - 1] ?? 'someday';

/**
 * Where a card behind `tabId`, with no date, goes in the `to` layout (D-176); null when the
 * tab is there too (or, for a month tab in Days + Seasons, shown behind its season).
 */
export function modeSwitchTarget(
  tabId: TabId,
  to: ModeId,
  today: LocalDate,
  from: TabSettings,
): FileTarget | null {
  if (from.mode === to) return null;
  const week: FileTarget = { date: addDays(today, 7) };
  const month: FileTarget = { date: endOfMonth(today) };
  switch (to) {
    case 'broad':
      if (tabId === 'nextWeek') return { tabId: 'weekly' };
      if (tabId === 'thisMonth' || tabId === 'nextMonth') return { tabId: 'monthly' };
      if (isSeason(tabId)) return { date: seasonStart(tabId, today) };
      if (monthOf(tabId) > 0) return { date: nextMonthStart(monthOf(tabId), today) };
      return null;
    case 'classic':
      if (tabId === 'nextWeek' || tabId === 'weekly') return week;
      if (tabId === 'thisMonth' || tabId === 'monthly') return month;
      if (tabId === 'nextMonth') return { tabId: monthTab(addMonths(startOfMonth(today), 1)) };
      if (isSeason(tabId)) return { tabId: monthTab(seasonStart(tabId, today)) };
      return null;
    case 'daysSeasons':
      if (tabId === 'weekly') return { tabId: 'nextWeek' };
      if (tabId === 'monthly') return { tabId: 'thisMonth' };
      return null;
  }
}

/** Every week on the last day of the week, or every month on its last day (D-164). */
function lastDayRule(
  home: FrequencyTabId,
  today: LocalDate,
  weekStartsOn: Weekday,
): RecurrenceRule {
  if (home === 'weekly') {
    const start = addDays(startOfWeek(today, weekStartsOn), 6);
    return {
      freq: 'weekly',
      interval: 1,
      byWeekday: [weekdayOf(start)],
      weekStart: weekStartsOn,
      start,
      end: { type: 'never' },
    };
  }
  return {
    freq: 'monthly',
    interval: 1,
    monthly: { by: 'dayOfMonth', day: 31 },
    start: endOfMonth(today),
    end: { type: 'never' },
  };
}

function moved(
  card: Card,
  to: ModeId,
  today: LocalDate,
  from: TabSettings,
): { changes: Partial<Card>; to: ModeSwitchTo } | null {
  if (to === from.mode || card.tabId === null) return null;
  if (to !== 'broad' && isFrequencyTab(card.tabId) && card.categoryId === 'recurring') {
    if (card.recurrence !== null) {
      return { changes: { tabId: null }, to: { date: card.dueDate ?? today } };
    }
    const rule = lastDayRule(card.tabId, today, from.weekStartsOn);
    const dueDate = card.dueDate === today ? today : rule.start;
    return { changes: { tabId: null, recurrence: rule, dueDate }, to: { repeats: rule } };
  }
  if (card.dueDate !== null) return null;
  const target = modeSwitchTarget(card.tabId, to, today, from);
  if (!target) return null;
  return 'date' in target
    ? { changes: { tabId: null, dueDate: target.date }, to: target }
    : { changes: { tabId: target.tabId }, to: target };
}

const sameTo = (a: ModeSwitchTo, b: ModeSwitchTo) =>
  'repeats' in a || 'repeats' in b
    ? 'repeats' in a && 'repeats' in b && JSON.stringify(a.repeats) === JSON.stringify(b.repeats)
    : 'date' in a
      ? 'date' in b && a.date === b.date
      : 'tabId' in b && a.tabId === b.tabId;

/**
 * What switching from the `from` layout to `to` would change (D-176): the cards that move,
 * grouped for the preview, and how many stay. Only active cards move; done, archived and
 * draft cards are left as they are.
 */
export function modeSwitch(
  {
    cards,
    from,
    to,
    today,
  }: {
    cards: readonly Card[];
    from: TabSettings;
    to: ModeId;
    today: LocalDate;
  },
  ctx: Pick<ModelContext, 'clock'>,
): ModeSwitchPlan {
  const moves: ModeSwitchMove[] = [];
  const groups: ModeSwitchGroup[] = [];
  let stay = 0;
  for (const card of cards) {
    if (card.status !== 'active') continue;
    const change = moved(card, to, today, from);
    if (!change || card.tabId === null) {
      stay += 1;
      continue;
    }
    const after: Card = { ...card, ...change.changes, updatedAt: timestamp(ctx.clock) };
    moves.push({ before: card, after });
    const group = groups.find((g) => g.from === card.tabId && sameTo(g.to, change.to));
    if (group) group.cards.push(after);
    else groups.push({ from: card.tabId, to: change.to, cards: [after] });
  }
  return { moves, groups, stay };
}
