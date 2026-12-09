/**
 * Where things lie on the Today table (part 11.4a, D-182): in one of three areas
 * (morning, afternoon, evening), and at a place inside it.
 */
import { DEFAULT_DAY_PART, type DayPart } from '../model/dayPart';
import type { CardKind } from '../model/category';

/** A spot on the table: an area, and a place inside it (null: at the end, D-182). */
export interface TableSpot {
  part: DayPart;
  place: number | null;
}

/** Something that can remember its spot: a card or a routine. */
export interface Placeable {
  id: string;
  dayPart: DayPart | null;
  dayPlace: number | null;
}

/**
 * Daily and recurring cards (and routines) remember their spot for next time; other cards
 * are moved for the day only (D-151, D-182).
 */
export function remembersSpot(kind: CardKind | undefined): boolean {
  return kind === 'daily' || kind === 'recurring';
}

/**
 * Where it lies today: where it was moved today, else where it remembers (if it does),
 * else the middle area, at the end.
 */
export function spotOnTable(
  item: Placeable,
  remembers: boolean,
  placedToday: Readonly<Record<string, TableSpot>>,
): TableSpot {
  const today = placedToday[item.id];
  if (today) return today;
  if (remembers && item.dayPart !== null) return { part: item.dayPart, place: item.dayPlace };
  return { part: DEFAULT_DAY_PART, place: null };
}

const RANK: Record<DayPart, number> = { morning: 0, afternoon: 1, evening: 2 };

/**
 * Area first (morning, afternoon, evening), then place; things with no place yet come
 * after the placed ones, in the order the caller breaks ties in. 0 if the same.
 */
export function compareSpots(a: TableSpot, b: TableSpot): number {
  const byPart = RANK[a.part] - RANK[b.part];
  if (byPart !== 0) return byPart;
  if (a.place === null || b.place === null) {
    return (a.place === null ? 1 : 0) - (b.place === null ? 1 : 0);
  }
  return a.place - b.place;
}
