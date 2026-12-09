import { describe, expect, it } from 'vitest';
import { fixedClock } from '@domain/clock';
import {
  createCard,
  createRoutine,
  localDate as d,
  sequentialIds,
  type CardInput,
} from '@domain/model';
import type { Repositories } from '@data/repositories';
import { testCtx } from '../test/db';
import { testStore } from '../test/store';
import { createAppStore, type AppStore } from './appStore';
import { todayView } from './selectors';

// Morning, afternoon and evening on Today (part 11.4a, D-182).

async function reopen(repos: Repositories, now: string) {
  const store = createAppStore({
    clock: fixedClock(now),
    newId: sequentialIds('z'),
    connect: () => Promise.resolve(repos),
  });
  await store.getState().load();
  return store;
}

// Thursday, Dec 3 2026.
async function setup(cards: (Partial<CardInput> & { title: string })[]) {
  const env = await testStore({ firstRunDone: true });
  const ctx = testCtx();
  for (const [i, input] of cards.entries()) {
    await env.repos.cards.save({
      ...createCard(
        { categoryId: 'oneTime', status: 'active', dueDate: d('2026-12-03'), ...input },
        ctx,
      ),
      id: input.title,
      createdAt: `2026-12-01T0${String(i)}:00:00.000Z`,
    });
  }
  await env.store.getState().load();
  return env;
}

/** The table, as titles (routines by name), with the area each lies in. */
function table(store: AppStore) {
  const s = store.getState();
  return todayView(s.settings, s.categories, s.cards, s.todayRecords, s.table, s.today, s.routines)
    .entries.map((e) => (e.kind === 'routine' ? e.routine.name : e.card.title))
    .join(', ');
}

describe('moving cards between the areas of Today (D-182)', () => {
  it('starts with everything in the old order, then puts a card where it is dropped', async () => {
    const { store } = await setup([
      { title: 'Pay rent' },
      { title: 'Stretch', categoryId: 'daily', dueDate: null },
      { title: 'Dishes', categoryId: 'daily', dueDate: null },
    ]);
    expect(table(store)).toBe('Stretch, Dishes, Pay rent');
    await store.getState().arrangeOnTable('Dishes', 'evening');
    expect(table(store)).toBe('Stretch, Pay rent, Dishes');
    await store.getState().arrangeOnTable('Pay rent', 'morning');
    expect(table(store)).toBe('Pay rent, Stretch, Dishes');
    await store.getState().arrangeOnTable('Stretch', 'morning', 0);
    expect(table(store)).toBe('Stretch, Pay rent, Dishes');
  });

  it('remembers a daily card’s spot for the next days, and a one-time card’s for today only', async () => {
    const { store, repos } = await setup([
      { title: 'Pay rent' },
      { title: 'Stretch', categoryId: 'daily', dueDate: null },
      { title: 'Dishes', categoryId: 'daily', dueDate: null },
    ]);
    await store.getState().arrangeOnTable('Dishes', 'evening');
    await store.getState().arrangeOnTable('Pay rent', 'evening', 0);
    expect(table(store)).toBe('Stretch, Pay rent, Dishes');

    // Saved: the same table when the app opens again today…
    expect(table(await reopen(repos, '2026-12-03T20:00:00'))).toBe('Stretch, Pay rent, Dishes');
    expect(await repos.cards.get('Dishes')).toMatchObject({ dayPart: 'evening', dayPlace: 2 });
    expect(await repos.cards.get('Pay rent')).toMatchObject({ dayPart: null, dayPlace: null });
    // …and the next day, the daily card is still in the evening; the overdue one-time card
    // is back in the middle.
    expect(table(await reopen(repos, '2026-12-04T08:00:00'))).toBe('Stretch, Pay rent, Dishes');
    const next = await reopen(repos, '2026-12-04T08:00:00');
    expect(next.getState().table.placed).toEqual({});
  });

  it('moves a routine as a whole, and remembers it', async () => {
    const { repos } = await setup([
      { title: 'Pay rent' },
      { title: 'Shoes', categoryId: 'daily', dueDate: null },
    ]);
    const routine = createRoutine({ name: 'Up and dressed', cardIds: ['Shoes'] }, testCtx());
    await repos.routines.save(routine);
    const store = await reopen(repos, '2026-12-03T08:00:00');
    expect(table(store)).toBe('Up and dressed, Pay rent');
    await store.getState().arrangeOnTable(routine.id, 'evening');
    expect(table(store)).toBe('Pay rent, Up and dressed');
    expect(await repos.routines.get(routine.id)).toMatchObject({
      dayPart: 'evening',
      dayPlace: 1,
      cardIds: ['Shoes'],
    });
  });

  it('keeps a gap in its area, and closes it there when condensed', async () => {
    const { store } = await setup([
      { title: 'Stretch', categoryId: 'daily', dueDate: null },
      { title: 'Bed', categoryId: 'daily', dueDate: null },
      { title: 'Pay rent' },
    ]);
    await store.getState().arrangeOnTable('Stretch', 'morning');
    await store.getState().arrangeOnTable('Bed', 'morning');
    await store.getState().completeOnTable('Stretch');
    const s = store.getState();
    const view = todayView(s.settings, s.categories, s.cards, s.todayRecords, s.table, s.today);
    expect(view.slots.map((slot) => [slot.card.title, slot.gap])).toEqual([
      ['Stretch', true],
      ['Bed', false],
      ['Pay rent', false],
    ]);
    await store.getState().condense();
    expect(table(store)).toBe('Bed, Pay rent');
  });

  it('does nothing for something that isn’t on the table', async () => {
    const { store } = await setup([{ title: 'Pay rent' }]);
    const before = store.getState().table;
    await store.getState().arrangeOnTable('nothing', 'evening');
    expect(store.getState().table).toBe(before);
  });
});
