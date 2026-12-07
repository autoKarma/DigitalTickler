/**
 * Moving the box forward from the last day the app was open to today (WL 8.8; D-061–D-063).
 *
 * Skips only ever come from something the user did (D-063). Days that pass unanswered are
 * not recorded at all: within the last 7 days they are offered for catch-up; older ones
 * simply stay blank (no record), which metrics show as an empty square.
 */
import type { Card } from '../model/card';
import { kindOf, type Category } from '../model/category';
import { createCompletion, type CompletionRecord } from '../model/completion';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { ModeId } from '../model/tab';
import { nextOccurrence } from '../recurrence/occurrences';
import { addDays } from '../tabs/dates';
import { catchUpItems, type CatchUpItem } from './catchUp';
import { backHome, isUnscheduled } from './frequency';
import { advanceBucket } from './placement';
import { activePause } from './pause';
import { unpull } from './pull';
import { seasonsEndedBetween } from './seasons';

export interface RolloverInput {
  cards: readonly Card[];
  categories: readonly Category[];
  records: readonly CompletionRecord[];
  /** The last day the app was open (rollover already ran for it). */
  lastOpened: LocalDate;
  today: LocalDate;
  /** The first day catch-up may still offer (the day it was last finished; D-084). */
  catchUpFrom?: LocalDate | undefined;
  /** The card-box layout, for the bucket rules (D-172). Days + Seasons by default. */
  mode?: ModeId | undefined;
}

export interface RolloverResult {
  /** Cards that changed (only those). */
  cards: Card[];
  /** New completion records (season-passed skips). */
  records: CompletionRecord[];
  /** Unanswered days within the catch-up window, oldest first. */
  catchUp: CatchUpItem[];
}

export function rollover(input: RolloverInput, ctx: ModelContext): RolloverResult {
  const { today, lastOpened } = input;
  const elapsedSeasons = lastOpened < today ? seasonsEndedBetween(lastOpened, today) : [];

  const changed: Card[] = [];
  const records: CompletionRecord[] = [];
  const catchUp = catchUpItems({ ...input, from: input.catchUpFrom });

  for (const original of input.cards) {
    if (original.status !== 'active') continue;
    const kind = kindOf(original.categoryId, input.categories);
    let card = original;

    // Pulled to an earlier day that ended unmarked: back to its usual day, no record (D-102).
    if (kind === 'recurring' && card.pulledFrom !== null && card.dueDate !== null) {
      if (card.dueDate < today) card = unpull(card, ctx);
    }

    // A daily card back from its pause: the day it was paused till has done its job (D-136).
    if (kind === 'daily' && card.dueDate !== null && !activePause(card, today)) {
      card = { ...card, dueDate: null, tabId: null, updatedAt: timestamp(ctx.clock) };
    }

    // A Weekly or Monthly card pulled to a day that ended undone: back behind its tab,
    // quietly (D-173).
    if (kind === 'recurring' && isUnscheduled(card) && card.dueDate !== null) {
      if (card.dueDate < today) card = backHome(card, ctx);
    }

    if (kind === 'recurring' && card.recurrence && card.dueDate !== null && card.dueDate < today) {
      const next = nextOccurrence(card.recurrence, today, { inclusive: true });
      const now = timestamp(ctx.clock);
      card =
        next === null
          ? { ...card, status: 'done', doneAt: now, movedFrom: null, updatedAt: now }
          : { ...card, dueDate: next, movedFrom: null, updatedAt: now };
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
      const advanced = advanceBucket(card, today, input.mode);
      if (advanced !== card) card = { ...advanced, updatedAt: timestamp(ctx.clock) };
    }

    if (card !== original) changed.push(card);
  }

  return { cards: changed, records, catchUp };
}

function skip(card: Card, date: LocalDate, ctx: ModelContext): CompletionRecord {
  return createCompletion({ cardId: card.id, date, outcome: 'skipped' }, ctx);
}
