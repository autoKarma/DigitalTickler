/**
 * Morning, afternoon and evening on the Today table (part 11.4b, D-182): which area each
 * entry lies in, where each area starts, and where a dropped card goes.
 */
import { tableItems, type TableEntry, type TableItem, type TableSpot } from '@domain/advance';
import type { Category, DayPart } from '@domain/model';

/** The id of a table entry: its card's, or its routine's. */
export const entryId = (entry: TableEntry): string =>
  entry.kind === 'routine' ? entry.routine.id : entry.card.id;

/** Drop target ids: a slot on the table, or an area bar. Card and folder ids never use these. */
export const SLOT_DROP = 'at|';
export const AREA_DROP = 'area|';

export interface EntryArea {
  part: DayPart;
  /** The first entry of its area: the area's label goes above it. */
  first: boolean;
}

/** Each entry's area, by entry id, in table order. */
export function entryAreas(
  entries: readonly TableEntry[],
  categories: readonly Category[],
  placedToday: Readonly<Record<string, TableSpot>>,
): Map<string, EntryArea> {
  const areas = new Map<string, EntryArea>();
  let previous: DayPart | null = null;
  for (const item of tableItems(entries, categories, placedToday)) {
    areas.set(item.id, { part: item.part, first: item.part !== previous });
    previous = item.part;
  }
  return areas;
}

export interface Drop {
  part: DayPart;
  /** Where in the area, among what is already there; undefined: at the end. */
  index?: number;
}

/**
 * Where a card carried to the table goes: dropped on an area bar, at the end of that area;
 * dropped on a card or gap, just before it, or after it if `after` (its right half).
 * Null: not a table target, or the card itself.
 */
export function dropOnTable(
  overId: string,
  after: boolean,
  items: readonly TableItem[],
  movingId: string,
): Drop | null {
  if (overId.startsWith(AREA_DROP)) {
    const part = asPart(overId.slice(AREA_DROP.length));
    return part ? { part } : null;
  }
  if (!overId.startsWith(SLOT_DROP)) return null;
  const targetId = overId.slice(SLOT_DROP.length);
  if (targetId === movingId) return null;
  const target = items.find((i) => i.id === targetId);
  if (!target) return null;
  const inArea = items.filter((i) => i.part === target.part && i.id !== movingId);
  const index = inArea.findIndex((i) => i.id === targetId) + (after ? 1 : 0);
  return { part: target.part, index };
}

function asPart(value: string): DayPart | null {
  return value === 'morning' || value === 'afternoon' || value === 'evening' ? value : null;
}
