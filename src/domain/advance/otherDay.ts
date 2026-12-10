/**
 * The days before and after today, seen from Today (part 13.5, D-198, D-200): what
 * happened on a past day of the last week, and which cards come up on a day of the week
 * ahead.
 */
import type { Card } from '../model/card';
import { kindOf, type CardKind, type Category } from '../model/category';
import { createCompletion, type CompletionRecord } from '../model/completion';
import type { ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import { occurrencesBetween } from '../recurrence/occurrences';
import type { TabSettings } from '../tabs/engine';
import { addDays, maxDate } from '../tabs/dates';
import type { ActionResult, FileTarget } from './actions';
import { catchUpItems, catchUpMove, catchUpOutcome, reopenCard } from './catchUp';
import { isPausedOn } from './pause';
import { tableSlots } from './today';

/** How many days back and ahead Today can show (D-198). */
export const DAY_PAGER_DAYS = 7;

/** A day `offset` days from today, kept within the pager's reach. */
export function pagerOffset(offset: number): number {
  return Math.max(-DAY_PAGER_DAYS, Math.min(DAY_PAGER_DAYS, Math.trunc(offset)));
}

/**
 * Whether a recurring card comes up on `date`, after today: on its next date, then on
 * each later occurrence of its schedule, as it would once that date is done (D-200).
 */
function recursOn(card: Card, date: LocalDate, today: LocalDate): boolean {
  if (card.dueDate === null) return false;
  if (card.dueDate === date) return true;
  if (!card.recurrence) return false;
  // Done on its next date, it moves on from the occurrence it stands for (D-102).
  const occurrence = card.pulledFrom ?? card.dueDate;
  const after = addDays(maxDate(occurrence, today), 1);
  return after <= date && occurrencesBetween(card.recurrence, after, date).includes(date);
}

export interface FutureDayInput {
  cards: readonly Card[];
  categories: readonly Category[];
  /** A day after today. */
  date: LocalDate;
  today: LocalDate;
}

/**
 * The cards that come up on a day after today (D-198, D-200), in table order: cards dated
 * that day and recurring cards due then. Daily cards (and so routines) are left out, and
 * so are cards already on today's table (overdue or waiting for a new date) and cards in
 * folders with no date, which never come up on a day of their own.
 */
export function futureDayCards({ cards, categories, date, today }: FutureDayInput): Card[] {
  if (date <= today) return [];
  const coming = cards.filter((card) => {
    if (card.status !== 'active' || card.needsReschedule) return false;
    const kind = kindOf(card.categoryId, categories);
    if (kind === undefined || kind === 'daily') return false;
    if (kind === 'recurring') return !isPausedOn(card, date) && recursOn(card, date, today);
    return card.dueDate === date;
  });
  return tableSlots(coming, [], categories).map((slot) => slot.card);
}

/**
 * Whether a card shown on a day ahead can be finished from there (part 13.6, D-198, D-201,
 * D-202): a one-time, recurring or project card on its own next date. It is finished today,
 * as if moved to today and done (a recurring card counts on that occurrence, D-102). A
 * recurring card's later occurrences can't: the one before is still to do. Ideas can't.
 */
export function canFinishAhead(
  card: Card,
  kind: CardKind | undefined,
  date: LocalDate,
  today: LocalDate,
): boolean {
  if (date <= today || card.status !== 'active' || card.needsReschedule) return false;
  return (
    (kind === 'oneTime' || kind === 'recurring' || kind === 'project') && card.dueDate === date
  );
}

export interface PastDay {
  /** Done that day, in the order they were done. */
  done: Card[];
  /** Skipped that day, in the order they were skipped. */
  skipped: Card[];
  /** Due that day with nothing marked (or left blank), in table order. */
  unmarked: Card[];
}

export interface PastDayInput {
  cards: readonly Card[];
  categories: readonly Category[];
  /** Records for that day; others are ignored. */
  records: readonly CompletionRecord[];
  /** A day before today, within the last week. */
  date: LocalDate;
  today: LocalDate;
}

/**
 * What happened on a past day (D-198, D-200): the cards done and skipped that day, from
 * its records, and those due that day with no mark, as catch-up finds them (WL 8.8). A
 * card marked twice that day counts by its latest mark. Deleted cards are left out.
 */
export function pastDay({ cards, categories, records, date, today }: PastDayInput): PastDay {
  const empty: PastDay = { done: [], skipped: [], unmarked: [] };
  if (date >= today) return empty;
  const byId = new Map(cards.map((c) => [c.id, c]));
  const latest = new Map<string, CompletionRecord>();
  for (const record of records) {
    if (record.date !== date) continue;
    const seen = latest.get(record.cardId);
    if (!seen || seen.recordedAt <= record.recordedAt) latest.set(record.cardId, record);
  }
  const marked = [...latest.values()].sort((a, b) =>
    a.recordedAt < b.recordedAt ? -1 : a.recordedAt > b.recordedAt ? 1 : 0,
  );
  const cardsMarked = (outcome: CompletionRecord['outcome']) =>
    marked
      .filter((r) => r.outcome === outcome)
      .map((r) => byId.get(r.cardId))
      .filter((c): c is Card => c !== undefined);

  const unmarkedIds = new Set(
    catchUpItems({ cards, categories, records, today })
      .filter((item) => item.date === date)
      .map((item) => item.cardId),
  );
  for (const card of cardsMarked('blank')) unmarkedIds.add(card.id);
  const unmarked = tableSlots(
    [...unmarkedIds].map((id) => byId.get(id)).filter((c): c is Card => c !== undefined),
    [],
    categories,
  ).map((slot) => slot.card);

  return { done: cardsMarked('completed'), skipped: cardsMarked('skipped'), unmarked };
}

/** A card's mark on a past day: done, skipped, or none (not marked, or left blank). */
export type PastMark = 'completed' | 'skipped' | null;

/**
 * The marks a card on a past day can be changed to (part 13.7, D-198, D-203): daily,
 * recurring and one-time cards take any mark but the one they have. Projects and ideas
 * have none to change.
 */
export function pastMarkChoices(kind: CardKind | undefined, current: PastMark): PastMark[] {
  if (kind !== 'daily' && kind !== 'recurring' && kind !== 'oneTime') return [];
  return (['completed', 'skipped', null] as const).filter((mark) => mark !== current);
}

/**
 * A change to a past day's mark (13.7): done, skipped (a one-time card is skipped to a
 * folder or date, as on Today and in catch-up), or the mark cleared.
 */
export type PastChange = 'completed' | 'skipped' | 'cleared' | { skipTo: FileTarget };

export interface PastChangeInput {
  /** The past day. */
  date: LocalDate;
  /** The card's mark on that day now. */
  current: PastMark;
  today: LocalDate;
  settings: TabSettings;
}

/**
 * Changes a card's mark on a past day (part 13.7, D-198, D-203). The day's records are
 * replaced by the ones returned.
 * - Daily and recurring cards: a record for the new mark, or none; the card itself has
 *   moved on and is unchanged.
 * - One-time cards: done finishes the card (a card already done stays done). One that was
 *   done that day and no longer is goes back on today's table: active again, and dated
 *   today if it has no earlier date. Skipped files it where the user chose, the skip on
 *   that day.
 */
export function changePastMark(
  card: Card,
  kind: CardKind,
  change: PastChange,
  { date, current, today, settings }: PastChangeInput,
  ctx: ModelContext,
): ActionResult {
  if (kind !== 'daily' && kind !== 'recurring' && kind !== 'oneTime') {
    throw new RangeError(`A ${kind} card has no mark to change`);
  }
  if (date >= today) throw new RangeError('Only a past day’s mark can be changed here');
  const undone =
    kind === 'oneTime' &&
    current === 'completed' &&
    change !== 'completed' &&
    card.status === 'done';
  const base = undone ? backOnTable(reopenCard(card, ctx), today) : card;
  if (change === 'cleared') return { card: base, records: [] };
  if (typeof change === 'object') {
    return catchUpMove(base, kind, date, change.skipTo, today, settings, ctx);
  }
  if (change === 'skipped' && kind === 'oneTime') {
    throw new RangeError('A one-time card is skipped to a folder or date');
  }
  if (kind === 'oneTime' && base.status === 'done') {
    const record = createCompletion(
      { cardId: card.id, date, outcome: 'completed', routineId: card.routineId },
      ctx,
    );
    return { card: base, records: [record] };
  }
  return catchUpOutcome(base, kind, date, change, ctx);
}

/** A one-time card no longer done lies on today's table: overdue, or dated today. */
function backOnTable(card: Card, today: LocalDate): Card {
  if (card.needsReschedule || (card.dueDate !== null && card.dueDate <= today)) return card;
  return { ...card, dueDate: today, tabId: null };
}
