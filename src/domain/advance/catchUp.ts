/**
 * Catch-up for past days (WL 8.8; D-063, D-084): which cards were due on a past day of the
 * last week and have no outcome yet, and what answering one does.
 *
 * - Daily cards: every day since they were filed. Recurring cards: every occurrence.
 * - One-time cards that are overdue: the day they were due. They are also still on Today
 *   (D-061); it is the same card, and marking it done here finishes it there too.
 * - Nothing before `from`: the day the user last finished catch-up. What they left
 *   unmarked then stays blank and isn't offered again.
 */
import type { Card } from '../model/card';
import { kindOf, type CardKind, type Category } from '../model/category';
import {
  createCompletion,
  type CompletionOutcome,
  type CompletionRecord,
} from '../model/completion';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import { occurrencesBetween } from '../recurrence/occurrences';
import { isPausedOn } from './pause';
import { addDays, maxDate } from '../tabs/dates';
import type { ActionResult, FileTarget } from './actions';
import type { TabSettings } from '../tabs/engine';
import { moveFromToday, movedFromFor } from './today';

/** How many past days can still be filled in (WL 8.8). */
export const CATCH_UP_DAYS = 7;

/** A past day a card was due, with no outcome recorded yet. */
export interface CatchUpItem {
  cardId: string;
  date: LocalDate;
}

export interface CatchUpInput {
  cards: readonly Card[];
  categories: readonly Category[];
  /** Outcomes already recorded for the past week (others are ignored). */
  records: readonly CompletionRecord[];
  today: LocalDate;
  /** The first day that may still be offered (the day catch-up was last finished). */
  from?: LocalDate | undefined;
}

/** Unanswered past days, oldest first (cards in the order given within a day). */
export function catchUpItems({
  cards,
  categories,
  records,
  today,
  from,
}: CatchUpInput): CatchUpItem[] {
  const windowStart = maxDate(
    addDays(today, -CATCH_UP_DAYS),
    from ?? addDays(today, -CATCH_UP_DAYS),
  );
  const yesterday = addDays(today, -1);
  const answered = new Set(records.map((r) => `${r.cardId}|${r.date}`));
  const items: CatchUpItem[] = [];
  const offer = (card: Card, dates: readonly LocalDate[]) => {
    for (const date of dates) {
      // Paused days aren't offered (D-136).
      if (isPausedOn(card, date)) continue;
      if (!answered.has(`${card.id}|${date}`)) items.push({ cardId: card.id, date });
    }
  };

  for (const card of cards) {
    if (card.status !== 'active') continue;
    const kind = kindOf(card.categoryId, categories);
    if (kind === 'daily' && card.filedOn !== null) {
      const days: LocalDate[] = [];
      for (
        let date = maxDate(windowStart, card.filedOn);
        date <= yesterday;
        date = addDays(date, 1)
      )
        days.push(date);
      offer(card, days);
    } else if (kind === 'recurring' && card.recurrence) {
      const start = maxDate(windowStart, card.filedOn ?? card.recurrence.start);
      if (start <= yesterday) offer(card, occurrencesBetween(card.recurrence, start, yesterday));
    } else if (kind === 'oneTime' && card.dueDate !== null) {
      if (card.dueDate >= windowStart && card.dueDate <= yesterday) offer(card, [card.dueDate]);
    }
  }
  return items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * Marks a past day (catch-up). Daily and recurring cards get a record for that day and are
 * otherwise unchanged (they have already moved on). A missed one-time card can only be
 * marked done: it is finished, with the record dated the day it was due.
 */
export function catchUpOutcome(
  card: Card,
  kind: CardKind,
  date: LocalDate,
  outcome: Exclude<CompletionOutcome, 'blank'>,
  ctx: ModelContext,
): ActionResult {
  if (kind === 'idea' || kind === 'project') {
    throw new RangeError(`A ${kind} card has nothing to catch up`);
  }
  if (kind === 'oneTime' && outcome !== 'completed') {
    throw new RangeError('A missed one-time card can only be marked done');
  }
  const record = createCompletion(
    { cardId: card.id, date, outcome, routineId: card.routineId },
    ctx,
  );
  if (kind !== 'oneTime') return { card, records: [record] };
  const now = timestamp(ctx.clock);
  return {
    card: { ...card, status: 'done', doneAt: now, needsReschedule: false, updatedAt: now },
    records: [record],
  };
}

/** Takes back "done" on a card (catch-up answer cleared): it is active again, as it was. */
export function reopenCard(card: Card, ctx: Pick<ModelContext, 'clock'>): Card {
  return { ...card, status: 'active', doneAt: null, updatedAt: timestamp(ctx.clock) };
}

/**
 * A card from catch-up dragged (or double-tapped) to a folder or date (D-086, D-087), as
 * on Today but for a past day, the skip recorded on that day:
 * - daily: skipped that day; wherever it was dropped, it carries on as usual;
 * - recurring: that occurrence is skipped and done on the folder's first day (or the
 *   date) instead; the schedule carries on from there (as `moveFromToday`). Before the
 *   next regular occurrence, done on the new day replaces that skip (D-091);
 * - one-time: filed there, so it leaves Today too.
 */
export function catchUpMove(
  card: Card,
  kind: CardKind,
  date: LocalDate,
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
  ctx: ModelContext,
): ActionResult {
  if (kind === 'daily') return catchUpOutcome(card, kind, date, 'skipped', ctx);
  if (kind !== 'oneTime' && kind !== 'recurring') {
    throw new RangeError(`A ${kind} card has nothing to catch up`);
  }
  const moved = moveFromToday({ ...card, movedFrom: null }, kind, target, today, settings, ctx);
  const after =
    kind === 'recurring' && moved.card.dueDate !== null
      ? { ...moved.card, movedFrom: movedFromFor(card, date, moved.card.dueDate) }
      : moved.card;
  return { card: after, records: moved.records.map((r) => ({ ...r, date })) };
}
