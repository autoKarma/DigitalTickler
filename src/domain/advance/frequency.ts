/**
 * Repeating cards in the Daily / Weekly / Monthly mode (WL 4.3; D-173).
 *
 * A Weekly or Monthly card lives behind its tab (its home). It has no schedule by default
 * (`recurrence: null`, no date), and comes to Today only when the user pulls it there
 * (`pullToToday`: dated today, home kept). Done, it goes back behind its home and shows as
 * done until the week or month ends (`doneThisPeriod`), at the bottom of its tab
 * (`bucketOrder`). The day ending first sends it back quietly (rollover).
 *
 * A card may have a schedule ("Mondays", "the first Friday"). It then comes to Today by
 * itself on its day, and waits behind its home the rest of the time (placement).
 */
import type { Card } from '../model/card';
import type { CompletionRecord } from '../model/completion';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { Weekday } from '../model/recurrence';
import { isFrequencyTab, type FrequencyTabId } from '../tabs/broad';
import { startOfMonth, startOfWeek } from '../tabs/dates';
import type { TabSettings } from '../tabs/engine';
import { fileCard, type FileTarget } from './actions';
import { pullCard } from './pull';

/**
 * The tab a repeating card lives behind: the Weekly or Monthly tab it was filed in, else
 * the one its schedule suits (D-173). Null for a card with neither.
 */
export function homeTab(card: Pick<Card, 'tabId' | 'recurrence'>): FrequencyTabId | null {
  if (isFrequencyTab(card.tabId)) return card.tabId;
  const rule = card.recurrence;
  if (!rule) return null;
  switch (rule.freq) {
    case 'daily':
      return rule.interval <= 7 ? 'weekly' : 'monthly';
    case 'weekly':
      return rule.interval === 1 ? 'weekly' : 'monthly';
    default:
      return 'monthly';
  }
}

/** A repeating card with no schedule: it repeats as often as its tab says (D-173). */
export function isUnscheduled(card: Card): boolean {
  return card.recurrence === null && isFrequencyTab(card.tabId);
}

/**
 * Pulls a Weekly or Monthly card with no schedule to Today (D-173): dated today, still
 * behind its home, so it goes back there when done or when the day ends. A card with a
 * schedule is pulled with `pullCard` instead, which remembers its occurrence (D-102).
 */
export function pullToToday(card: Card, today: LocalDate, ctx: Pick<ModelContext, 'clock'>): Card {
  if (!isUnscheduled(card)) {
    throw new RangeError(`Only a Weekly or Monthly card with no schedule is pulled this way`);
  }
  return { ...card, dueDate: today, movedFrom: null, updatedAt: timestamp(ctx.clock) };
}

/**
 * Moving a repeating card from an opened Weekly or Monthly folder (D-173): onto Daily (or
 * today's date) it is pulled to Today; onto the other tab it lives there from now on,
 * keeping its schedule. Nothing is recorded.
 */
export function moveRepeatingInBox(
  card: Card,
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): Card {
  const toToday = 'date' in target ? target.date === today : target.tabId === 'daily';
  if (toToday && isUnscheduled(card)) return pullToToday(card, today, ctx);
  if ('tabId' in target && isFrequencyTab(target.tabId)) {
    return fileCard(card, target, today, settings, ctx);
  }
  return pullCard(card, target, today, settings, ctx);
}

/** Back behind its home, with no date: done, skipped, or the day it was pulled to ended. */
export function backHome(card: Card, ctx: Pick<ModelContext, 'clock'>): Card {
  return { ...card, dueDate: null, movedFrom: null, updatedAt: timestamp(ctx.clock) };
}

/** The first day of the week or month a home tab's "done" lasts for (D-173). */
export function periodStart(
  home: FrequencyTabId,
  today: LocalDate,
  weekStartsOn: Weekday,
): LocalDate {
  return home === 'weekly' ? startOfWeek(today, weekStartsOn) : startOfMonth(today);
}

/**
 * The earliest day any card's "done" can date from today: the start of this week or this
 * month, whichever is earlier. The records from then on are the ones `doneThisPeriod` needs.
 */
export function periodRecordsFrom(today: LocalDate, weekStartsOn: Weekday): LocalDate {
  const week = startOfWeek(today, weekStartsOn);
  const month = startOfMonth(today);
  return week < month ? week : month;
}

/**
 * Whether a Weekly or Monthly card has been done this week or this month (D-173): it
 * shows a shade darker behind its tab until the period ends. False for other cards.
 */
export function doneThisPeriod(
  card: Card,
  records: readonly CompletionRecord[],
  today: LocalDate,
  weekStartsOn: Weekday,
): boolean {
  const home = homeTab(card);
  if (home === null) return false;
  const from = periodStart(home, today, weekStartsOn);
  return records.some(
    (r) => r.cardId === card.id && r.outcome === 'completed' && r.date >= from && r.date <= today,
  );
}

/**
 * The order of the cards behind a Weekly or Monthly tab (D-173): the ones still to do this
 * week or month first, the done ones at the bottom, each keeping the order it came in.
 */
export function bucketOrder(
  cards: readonly Card[],
  records: readonly CompletionRecord[],
  today: LocalDate,
  weekStartsOn: Weekday,
): Card[] {
  const done = new Set(
    cards.filter((c) => doneThisPeriod(c, records, today, weekStartsOn)).map((c) => c.id),
  );
  return [...cards.filter((c) => !done.has(c.id)), ...cards.filter((c) => done.has(c.id))];
}
