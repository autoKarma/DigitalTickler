/**
 * Moving the box forward from the last day the app was open to today (WL 8.8; D-061–D-063).
 *
 * Skips only ever come from something the user did (D-063). Days that pass unanswered are
 * not recorded at all: within the last 7 days they are offered for catch-up; older ones
 * simply stay blank (no record), which metrics show as an empty square.
 */
import type { Card } from '../model/card';
import { kindOf, type Category } from '../model/category';
import {
  createCompletion,
  type CompletionOutcome,
  type CompletionRecord,
} from '../model/completion';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import { nextOccurrence, occurrencesBetween } from '../recurrence/occurrences';
import { addDays, maxDate } from '../tabs/dates';
import { advanceBucket } from './placement';
import { seasonsEndedBetween } from './seasons';

/** How many past days can still be filled in (WL 8.8). */
export const CATCH_UP_DAYS = 7;

/** A past day a daily or recurring card was due, with no outcome recorded yet. */
export interface CatchUpItem {
  cardId: string;
  date: LocalDate;
}

export interface RolloverInput {
  cards: readonly Card[];
  categories: readonly Category[];
  records: readonly CompletionRecord[];
  /** The last day the app was open (rollover already ran for it). */
  lastOpened: LocalDate;
  today: LocalDate;
}

export interface RolloverResult {
  /** Cards that changed (only those). */
  cards: Card[];
  /** New completion records (season-passed skips). */
  records: CompletionRecord[];
  /** Unanswered days within the catch-up window, oldest first. */
  catchUp: CatchUpItem[];
}

function catchUpFor(card: Card, dueDays: LocalDate[], answered: Set<string>): CatchUpItem[] {
  return dueDays
    .filter((date) => !answered.has(`${card.id}|${date}`))
    .map((date) => ({ cardId: card.id, date }));
}

export function rollover(input: RolloverInput, ctx: ModelContext): RolloverResult {
  const { today, lastOpened } = input;
  const windowStart = addDays(today, -CATCH_UP_DAYS);
  const yesterday = addDays(today, -1);
  const answered = new Set(input.records.map((r) => `${r.cardId}|${r.date}`));
  const elapsedSeasons = lastOpened < today ? seasonsEndedBetween(lastOpened, today) : [];

  const changed: Card[] = [];
  const records: CompletionRecord[] = [];
  const catchUp: CatchUpItem[] = [];

  for (const original of input.cards) {
    if (original.status !== 'active') continue;
    const kind = kindOf(original.categoryId, input.categories);
    let card = original;

    if (kind === 'daily' && card.filedOn !== null) {
      const from = maxDate(windowStart, card.filedOn);
      const days: LocalDate[] = [];
      for (let date = from; date <= yesterday; date = addDays(date, 1)) days.push(date);
      catchUp.push(...catchUpFor(card, days, answered));
    }

    if (kind === 'recurring' && card.recurrence) {
      const from = maxDate(windowStart, card.filedOn ?? card.recurrence.start);
      if (from <= yesterday) {
        const due = occurrencesBetween(card.recurrence, from, yesterday);
        catchUp.push(...catchUpFor(card, due, answered));
      }
      if (card.dueDate !== null && card.dueDate < today) {
        const next = nextOccurrence(card.recurrence, today, { inclusive: true });
        const now = timestamp(ctx.clock);
        card =
          next === null
            ? { ...card, status: 'done', doneAt: now, updatedAt: now }
            : { ...card, dueDate: next, updatedAt: now };
      }
    }

    if (card.dueDate === null && card.tabId !== null) {
      // Season-passed skip: only if the user saw the card in a review during that season
      // (or the review just before it) and left it there.
      for (const span of elapsedSeasons) {
        const kept = card.reviewKeptOn;
        if (
          card.tabId === span.season &&
          kept !== null &&
          kept >= addDays(span.start, -7) &&
          kept <= span.end
        ) {
          records.push(skip(card, span.end, ctx));
        }
      }
      const advanced = advanceBucket(card, today);
      if (advanced !== card) card = { ...advanced, updatedAt: timestamp(ctx.clock) };
    }

    if (card !== original) changed.push(card);
  }

  catchUp.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { cards: changed, records, catchUp };
}

function skip(card: Card, date: LocalDate, ctx: ModelContext): CompletionRecord {
  return createCompletion({ cardId: card.id, date, outcome: 'skipped' }, ctx);
}

/** Answers a catch-up item (completed or skipped on that past day). */
export function answerCatchUp(
  item: CatchUpItem,
  outcome: Exclude<CompletionOutcome, 'blank'>,
  ctx: ModelContext,
): CompletionRecord {
  return createCompletion({ cardId: item.cardId, date: item.date, outcome }, ctx);
}
