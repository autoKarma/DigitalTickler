import { describe, expect, it } from 'vitest';
import type { TableEntry, TableItem } from '@domain/advance';
import { createCard, defaultCategories } from '@domain/model';
import { testCtx } from '../../test/db';
import { AREA_DROP, SLOT_DROP, dropOnTable, entryAreas, entryId } from './areas';

const items: TableItem[] = [
  { id: 'm1', part: 'morning' },
  { id: 'm2', part: 'morning' },
  { id: 'a1', part: 'afternoon' },
  { id: 'a2', part: 'afternoon' },
  { id: 'e1', part: 'evening' },
];

describe('dropOnTable (D-182)', () => {
  it('puts a card dropped on an area bar at the end of that area', () => {
    expect(dropOnTable(`${AREA_DROP}evening`, false, items, 'm1')).toEqual({ part: 'evening' });
    expect(dropOnTable(`${AREA_DROP}morning`, false, [], 'x')).toEqual({ part: 'morning' });
    expect(dropOnTable(`${AREA_DROP}noon`, false, items, 'm1')).toBeNull();
  });

  it('puts a card dropped on another card before it, or after it on its right half', () => {
    expect(dropOnTable(`${SLOT_DROP}a2`, false, items, 'e1')).toEqual({
      part: 'afternoon',
      index: 1,
    });
    expect(dropOnTable(`${SLOT_DROP}a2`, true, items, 'e1')).toEqual({
      part: 'afternoon',
      index: 2,
    });
  });

  it('counts the places without the moving card, when it moves inside its own area', () => {
    expect(dropOnTable(`${SLOT_DROP}m2`, true, items, 'm1')).toEqual({ part: 'morning', index: 1 });
    expect(dropOnTable(`${SLOT_DROP}m1`, false, items, 'm2')).toEqual({
      part: 'morning',
      index: 0,
    });
  });

  it('ignores a drop on the card itself, on something unknown, or on a folder', () => {
    expect(dropOnTable(`${SLOT_DROP}m1`, false, items, 'm1')).toBeNull();
    expect(dropOnTable(`${SLOT_DROP}gone`, false, items, 'm1')).toBeNull();
    expect(dropOnTable('nextWeek', false, items, 'm1')).toBeNull();
  });
});

describe('entryAreas', () => {
  it('gives each entry its area, and marks the first of each', () => {
    const ctx = testCtx();
    const categories = defaultCategories(ctx);
    const card = (title: string, dayPart: 'morning' | 'evening' | null) => ({
      ...createCard({ categoryId: 'daily', title, status: 'active', dayPart }, ctx),
      id: title,
    });
    const entries: TableEntry[] = [
      card('Bed', 'morning'),
      card('Stretch', 'morning'),
      card('Pay rent', null),
      card('Dishes', 'evening'),
    ].map((c) => ({ kind: 'card', card: c, gap: false }));
    const areas = entryAreas(entries, categories, {});
    expect([...areas]).toEqual([
      ['Bed', { part: 'morning', first: true }],
      ['Stretch', { part: 'morning', first: false }],
      ['Pay rent', { part: 'afternoon', first: true }],
      ['Dishes', { part: 'evening', first: true }],
    ]);
    expect(entries.map(entryId)).toEqual(['Bed', 'Stretch', 'Pay rent', 'Dishes']);
  });
});
