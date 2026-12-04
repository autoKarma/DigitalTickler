/**
 * Today's piles with routines stacked (WL 8.5; D-110): a routine's finished items show
 * as one pink routine card with white cards under it, instead of one by one.
 */
import type { Card } from '../model/card';
import type { Routine } from '../model/routine';

export type PileEntry =
  | { kind: 'card'; card: Card }
  /** The routine's finished items, in the order they were finished. */
  | { kind: 'routine'; routine: Routine; cards: Card[] };

/**
 * The pile (oldest first) with each routine's items gathered into one entry, placed where
 * its latest item was finished. A card whose routine no longer exists stays on its own.
 */
export function pileEntries(cards: readonly Card[], routines: readonly Routine[]): PileEntry[] {
  const byId = new Map(routines.map((r) => [r.id, r]));
  const groups = new Map<string, Card[]>();
  const last = new Map<string, number>();
  cards.forEach((card, index) => {
    if (card.routineId === null || !byId.has(card.routineId)) return;
    groups.set(card.routineId, [...(groups.get(card.routineId) ?? []), card]);
    last.set(card.routineId, index);
  });
  const entries: PileEntry[] = [];
  cards.forEach((card, index) => {
    const routine = card.routineId === null ? undefined : byId.get(card.routineId);
    if (!routine) {
      entries.push({ kind: 'card', card });
    } else if (last.get(routine.id) === index) {
      entries.push({ kind: 'routine', routine, cards: groups.get(routine.id) ?? [] });
    }
  });
  return entries;
}
