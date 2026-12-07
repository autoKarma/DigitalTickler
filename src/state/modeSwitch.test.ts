import { describe, expect, it } from 'vitest';
import { createCard, localDate, type Card } from '@domain/model';
import { testStore } from '../test/store';

// Thursday, Dec 3 2026 (testStore's clock).
async function setup(cards: Partial<Card>[]) {
  const { store, repos, ctx } = await testStore({ firstRunDone: true, mode: 'broad' });
  await repos.cards.saveMany(
    cards.map((c, i) => ({
      ...createCard(
        {
          categoryId: 'recurring',
          title: `Card ${String(i)}`,
          status: 'active',
          tabId: 'weekly',
          ...c,
        },
        ctx,
      ),
      id: `c${String(i)}`,
    })),
  );
  await store.getState().load();
  return { store, repos };
}

describe('switching the card box layout (D-176)', () => {
  it('plans, switches and saves, and Undo puts everything back', async () => {
    const { store, repos } = await setup([
      { recurrence: null },
      { categoryId: 'oneTime', tabId: 'monthly' },
      { categoryId: 'oneTime', tabId: null, dueDate: localDate('2026-12-20') },
    ]);
    const plan = store.getState().planModeSwitch('daysSeasons');
    expect(plan.moves).toHaveLength(2);
    expect(plan.stay).toBe(1);

    const change = await store.getState().switchMode('daysSeasons');
    if (!change) throw new Error('no change');
    expect(store.getState().settings.mode).toBe('daysSeasons');
    expect((await repos.settings.get()).mode).toBe('daysSeasons');
    expect(await repos.cards.get('c0')).toMatchObject({
      tabId: null,
      dueDate: '2026-12-05',
      recurrence: { freq: 'weekly', byWeekday: [6] },
    });
    expect(store.getState().cards.find((c) => c.id === 'c1')?.tabId).toBe('thisMonth');

    await store.getState().undoModeSwitch(change);
    expect(store.getState().settings.mode).toBe('broad');
    expect(await repos.cards.get('c0')).toMatchObject({ tabId: 'weekly', recurrence: null });
    expect(store.getState().cards.find((c) => c.id === 'c1')?.tabId).toBe('monthly');
  });

  it('does nothing when the layout is already chosen', async () => {
    const { store } = await setup([{}]);
    expect(await store.getState().switchMode('broad')).toBeNull();
  });
});
