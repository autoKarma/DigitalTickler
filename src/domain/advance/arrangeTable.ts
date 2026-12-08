/**
 * Moving things between the Today table's areas (part 11.4a, D-182): a card or routine
 * dropped in an area stays at that spot. Daily and recurring cards and routines remember
 * it for next time; other cards keep it for the day only.
 */
import type { Clock } from '../clock';
import { touch, type Card } from '../model/card';
import { kindOf, type Category } from '../model/category';
import type { DayPart } from '../model/dayPart';
import type { Routine } from '../model/routine';
import { remembersSpot, spotOnTable, type TableSpot } from './dayParts';
import type { TableEntry } from './routineTable';
import type { TodayTable } from './today';

/** Something on the table (a card, a gap or a routine), with the area it lies in. */
export interface TableItem {
  id: string;
  part: DayPart;
}

/** The table's entries (cards, gaps and routines) with the area each lies in. */
export function tableItems(
  entries: readonly TableEntry[],
  categories: readonly Category[],
  placedToday: Readonly<Record<string, TableSpot>>,
): TableItem[] {
  return entries.map((entry) =>
    entry.kind === 'routine'
      ? { id: entry.routine.id, part: spotOnTable(entry.routine, true, placedToday).part }
      : {
          id: entry.card.id,
          part: spotOnTable(
            entry.card,
            remembersSpot(kindOf(entry.card.categoryId, categories)),
            placedToday,
          ).part,
        },
  );
}

/** A new spot for something on the table. */
export interface SpotChange {
  id: string;
  spot: TableSpot;
}

/**
 * Moves `id` into area `to`, at `index` among what is already there (at the end when
 * omitted or past the end). `items` is the table in its order. Everything in that area
 * gets its place again, 1, 2, 3…, so the order on screen is the order kept; the area it
 * left keeps its places.
 */
export function arrange(
  items: readonly TableItem[],
  id: string,
  to: DayPart,
  index?: number,
): SpotChange[] {
  const others = items.filter((item) => item.part === to && item.id !== id).map((i) => i.id);
  const at = Math.max(0, Math.min(index ?? others.length, others.length));
  const order = [...others.slice(0, at), id, ...others.slice(at)];
  return order.map((itemId, i) => ({ id: itemId, spot: { part: to, place: i + 1 } }));
}

export interface Arranged {
  /** Cards that remember their new spot (daily, recurring), changed only. */
  cards: Card[];
  /** Routines with a new spot, changed only. */
  routines: Routine[];
  /** The table, with today's moves of the other cards. */
  table: TodayTable;
}

/**
 * Where each change is kept: on the routine or the daily or recurring card itself (for
 * next time), or on today's table (one-time, idea and project cards, for today only).
 */
export function applyArrangement(
  changes: readonly SpotChange[],
  state: {
    cards: readonly Card[];
    routines: readonly Routine[];
    categories: readonly Category[];
    table: TodayTable;
    clock: Clock;
  },
): Arranged {
  const cards = new Map(state.cards.map((c) => [c.id, c]));
  const routines = new Map(state.routines.map((r) => [r.id, r]));
  const placed = new Map(Object.entries(state.table.placed));
  const changedCards: Card[] = [];
  const changedRoutines: Routine[] = [];
  const same = (x: { dayPart: DayPart | null; dayPlace: number | null }, spot: TableSpot) =>
    x.dayPart === spot.part && x.dayPlace === spot.place;
  for (const { id, spot } of changes) {
    const routine = routines.get(id);
    const card = cards.get(id);
    if (routine) {
      placed.delete(id);
      if (!same(routine, spot)) {
        changedRoutines.push(
          touch({ ...routine, dayPart: spot.part, dayPlace: spot.place }, state.clock),
        );
      }
    } else if (card && remembersSpot(kindOf(card.categoryId, state.categories))) {
      placed.delete(id);
      if (!same(card, spot)) {
        changedCards.push(
          touch({ ...card, dayPart: spot.part, dayPlace: spot.place }, state.clock),
        );
      }
    } else {
      placed.set(id, spot);
    }
  }
  return {
    cards: changedCards,
    routines: changedRoutines,
    table: { ...state.table, placed: Object.fromEntries(placed) },
  };
}
