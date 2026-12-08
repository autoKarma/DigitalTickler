import type { Active, Over } from '@dnd-kit/core';
import { describe, expect, it } from 'vitest';
import { dragLabel, dropAnnouncements, listAnnouncements } from './announcements';

const thing = (id: string, data: Record<string, unknown> | undefined) =>
  ({
    id,
    data: { current: data },
    rect: { current: { initial: null, translated: null } },
  }) as unknown as Active & Over;

const card = thing('3f2a-uuid', dragLabel('Pay rent'));
const folder = thing('nextWeek', dragLabel('Next week'));

describe('drop announcements (D-181)', () => {
  it('names the card and the folder, never their ids', () => {
    expect(dropAnnouncements.onDragStart({ active: card })).toBe('Picked up “Pay rent”.');
    expect(dropAnnouncements.onDragOver({ active: card, over: folder })).toBe(
      '“Pay rent” is over Next week.',
    );
    expect(dropAnnouncements.onDragEnd({ active: card, over: folder })).toBe(
      '“Pay rent” was dropped on Next week.',
    );
    expect(dropAnnouncements.onDragEnd({ active: card, over: null })).toBe(
      '“Pay rent” was put back.',
    );
    expect(dropAnnouncements.onDragCancel({ active: card, over: folder })).toBe(
      '“Pay rent” was put back.',
    );
  });

  it('says nothing when the card leaves a folder', () => {
    expect(dropAnnouncements.onDragOver({ active: card, over: null })).toBeUndefined();
  });

  it('falls back to plain words for something without a name', () => {
    const unnamed = thing('x', undefined);
    const blank = thing('y', dragLabel('  '));
    expect(dropAnnouncements.onDragStart({ active: blank })).toBe('Picked up the card.');
    expect(dropAnnouncements.onDragEnd({ active: unnamed, over: unnamed })).toBe(
      'The card was dropped on a folder.',
    );
  });
});

describe('list announcements (D-181)', () => {
  const inList = (label: string, index: number) =>
    thing(label, { ...dragLabel(label), sortable: { index, items: ['a', 'b', 'c'] } });

  it('names the item and says where it is', () => {
    const shoes = inList('Shoes', 0);
    expect(listAnnouncements.onDragStart({ active: shoes })).toBe(
      'Picked up “Shoes”, at position 1 of 3.',
    );
    expect(listAnnouncements.onDragOver({ active: shoes, over: inList('Keys', 2) })).toBe(
      '“Shoes” is at position 3 of 3.',
    );
    expect(listAnnouncements.onDragEnd({ active: shoes, over: inList('Keys', 1) })).toBe(
      '“Shoes” was dropped at position 2 of 3.',
    );
    expect(listAnnouncements.onDragEnd({ active: shoes, over: null })).toBe(
      '“Shoes” was put back.',
    );
    expect(listAnnouncements.onDragCancel({ active: shoes, over: null })).toBe(
      '“Shoes” was put back.',
    );
  });

  it('leaves the position out when it isn’t known', () => {
    const keys = thing('k', dragLabel('Keys'));
    expect(listAnnouncements.onDragStart({ active: keys })).toBe('Picked up “Keys”.');
    expect(listAnnouncements.onDragOver({ active: keys, over: null })).toBeUndefined();
  });
});
