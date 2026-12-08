/**
 * Routine cards on the Today table (WL 8.2–8.3; part 5.2a): a routine's daily cards are
 * gathered onto one routine card, as tall as it needs to be (1, 2 or 3 slots) to show every
 * item still to do.
 */
import type { Card } from '../model/card';
import type { Category } from '../model/category';
import type { Routine } from '../model/routine';
import { spotOnTable, type TableSpot } from './dayParts';
import { cardTableOrder, compareTableOrder, type TableOrder, type TableSlot } from './today';

export type TableEntry =
  | { kind: 'card'; card: Card; gap: boolean }
  /**
   * A routine card: the items still to do today, in the routine's order. Once none are
   * left, it is a gap if any of them left one (they were done, not skipped or condensed).
   */
  | { kind: 'routine'; routine: Routine; items: Card[]; gap: boolean };

/**
 * The table's slots with each routine's cards gathered into one routine entry, by area and
 * place (D-182). A routine remembers its spot like a daily card; with no place yet, it sits
 * among the daily cards by when it was made, so it stays put as items are ticked off.
 */
export function tableEntries(
  slots: readonly TableSlot[],
  routines: readonly Routine[],
  categories: readonly Category[],
  placedToday: Readonly<Record<string, TableSpot>> = {},
): TableEntry[] {
  const byId = new Map(routines.map((r) => [r.id, r]));
  const members = new Map<string, TableSlot[]>();
  const entries: { entry: TableEntry; order: TableOrder }[] = [];
  for (const slot of slots) {
    const routine = slot.card.routineId === null ? undefined : byId.get(slot.card.routineId);
    if (!routine) {
      const { card, gap } = slot;
      entries.push({
        entry: { kind: 'card', card, gap },
        order: cardTableOrder(card, categories, placedToday),
      });
      continue;
    }
    const list = members.get(routine.id) ?? [];
    list.push(slot);
    members.set(routine.id, list);
  }
  for (const [routineId, list] of members) {
    const routine = byId.get(routineId);
    if (!routine) continue;
    const place = (card: Card) => {
      const i = routine.cardIds.indexOf(card.id);
      return i < 0 ? Number.MAX_SAFE_INTEGER : i;
    };
    const items = list
      .filter((s) => !s.gap)
      .map((s) => s.card)
      .sort((a, b) => place(a) - place(b));
    entries.push({
      entry: { kind: 'routine', routine, items, gap: items.length === 0 },
      order: {
        spot: spotOnTable(routine, true, placedToday),
        kind: 'daily',
        createdAt: routine.createdAt,
        id: routine.id,
      },
    });
  }
  return entries.sort((a, b) => compareTableOrder(a.order, b.order)).map((e) => e.entry);
}

export interface RoutineSize {
  /** Height of one card slot, px. */
  slotHeight: number;
  /** Gap between slots, px. */
  gap: number;
  /** Height taken by the title and the metrics strip, px. */
  chrome: number;
  /** Height of one item line, px (from the routine text size). */
  lineHeight: number;
}

/** How many item lines fit on a routine card 1, 2 and 3 slots tall (at least one). */
export function routineCapacity({
  slotHeight,
  gap,
  chrome,
  lineHeight,
}: RoutineSize): [number, number, number] {
  const lines = (span: number) =>
    Math.max(1, Math.floor((span * slotHeight + (span - 1) * gap - chrome) / lineHeight));
  return [lines(1), lines(2), lines(3)];
}

/**
 * The fewest whole slots that show every item still to do (WL 8.2), up to three; beyond
 * that, the list scrolls inside the card (D-108).
 */
export function routineSpan(items: number, capacity: readonly [number, number, number]): 1 | 2 | 3 {
  if (items <= capacity[0]) return 1;
  if (items <= capacity[1]) return 2;
  return 3;
}
