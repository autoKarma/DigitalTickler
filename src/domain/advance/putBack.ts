/**
 * Putting a finished card back on Today (D-100): a card completed, skipped or moved off the
 * table by mistake, after its Undo toast has gone. The card goes back where it was, with
 * any edits made since; the store removes the records the tap added.
 */
import type { Card } from '../model/card';
import { timestamp, type ModelContext } from '../model/ids';
import { tableAfterUndo, type TodayTable } from './today';

/**
 * The card back on Today: where and how it was filed before (`before`), with everything
 * else as it is now (`current`), so a title changed since stays changed.
 */
export function putBackCard(current: Card, before: Card, ctx: Pick<ModelContext, 'clock'>): Card {
  return {
    ...current,
    status: before.status,
    doneAt: before.doneAt,
    tabId: before.tabId,
    dueDate: before.dueDate,
    movedFrom: before.movedFrom,
    pulledFrom: before.pulledFrom,
    filedOn: before.filedOn,
    needsReschedule: before.needsReschedule,
    reviewKeptOn: before.reviewKeptOn,
    updatedAt: timestamp(ctx.clock),
  };
}

/** The card is off its pile and out of its gap; it is on the table again. */
export function tableAfterPutBack(table: TodayTable, cardId: string): TodayTable {
  return tableAfterUndo(table, cardId);
}

/** `id` back in `list` at the place it had in `previous`. */
function restoreIn(list: readonly string[], previous: readonly string[], id: string): string[] {
  const without = list.filter((x) => x !== id);
  const index = previous.indexOf(id);
  if (index < 0) return without;
  // After the cards that were before it and are still there.
  const earlier = new Set(previous.slice(0, index));
  let at = 0;
  without.forEach((x, i) => {
    if (earlier.has(x)) at = i + 1;
  });
  return [...without.slice(0, at), id, ...without.slice(at)];
}

/** Undo for putting a card back: it returns to its pile and gap as in `previous`. */
export function tableAfterUndoPutBack(
  table: TodayTable,
  previous: TodayTable,
  cardId: string,
): TodayTable {
  const finished = previous.finished[cardId];
  if (!finished) return table;
  return {
    date: table.date,
    gaps: restoreIn(table.gaps, previous.gaps, cardId),
    done: restoreIn(table.done, previous.done, cardId),
    skipped: restoreIn(table.skipped, previous.skipped, cardId),
    finished: { ...table.finished, [cardId]: finished },
  };
}
