/**
 * What a screen reader hears while a card is dragged (11.3, D-181). dnd-kit's own messages
 * read out internal ids; these use names. Every draggable and drop place puts its name in
 * its `data` (`dragLabel`).
 */
import type { Announcements, DataRef } from '@dnd-kit/core';

/** The `data` a draggable or drop place carries so it can be named. */
export interface DragLabel {
  label: string;
  [key: string]: unknown;
}

export function dragLabel(label: string): DragLabel {
  return { label };
}

function nameOf(thing: { data: DataRef } | null, fallback: string): string {
  const label = (thing?.data.current as Partial<DragLabel> | undefined)?.label;
  return typeof label === 'string' && label.trim() !== '' ? `“${label.trim()}”` : fallback;
}

const placeOf = (over: { data: DataRef }) => {
  const label = (over.data.current as Partial<DragLabel> | undefined)?.label;
  return typeof label === 'string' && label.trim() !== '' ? label.trim() : 'a folder';
};

/** A card carried to a folder or a routine. */
export const dropAnnouncements: Announcements = {
  onDragStart: ({ active }) => `Picked up ${nameOf(active, 'the card')}.`,
  onDragOver: ({ active, over }) =>
    over ? `${nameOf(active, 'The card')} is over ${placeOf(over)}.` : undefined,
  onDragEnd: ({ active, over }) =>
    over
      ? `${nameOf(active, 'The card')} was dropped on ${placeOf(over)}.`
      : `${nameOf(active, 'The card')} was put back.`,
  onDragCancel: ({ active }) => `${nameOf(active, 'The card')} was put back.`,
};

/** Where a sortable item is: "position 2 of 5". */
function positionOf(over: { data: DataRef } | null): string | null {
  const data = over?.data.current as { sortable?: { index: number; items: unknown[] } } | undefined;
  const sortable = data?.sortable;
  if (!sortable) return null;
  return `position ${String(sortable.index + 1)} of ${String(sortable.items.length)}`;
}

/** An item moved up or down in a list (a routine's items). */
export const listAnnouncements: Announcements = {
  onDragStart: ({ active }) => {
    const at = positionOf(active);
    return `Picked up ${nameOf(active, 'the item')}${at ? `, at ${at}` : ''}.`;
  },
  onDragOver: ({ active, over }) => {
    const at = positionOf(over);
    return at ? `${nameOf(active, 'The item')} is at ${at}.` : undefined;
  },
  onDragEnd: ({ active, over }) => {
    const at = positionOf(over);
    return at
      ? `${nameOf(active, 'The item')} was dropped at ${at}.`
      : `${nameOf(active, 'The item')} was put back.`;
  },
  onDragCancel: ({ active }) => `${nameOf(active, 'The item')} was put back.`,
};
