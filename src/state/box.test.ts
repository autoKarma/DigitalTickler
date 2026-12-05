import { describe, expect, it } from 'vitest';
import { createCard, localDate, type Card, type RecurrenceRule } from '@domain/model';
import { testStore } from '../test/store';

// Thursday, Dec 3 2026 (testStore's clock).
const saturdays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [6],
  start: localDate('2026-11-07'),
  end: { type: 'never' },
};

async function setup(...cards: Partial<Card>[]) {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  const saved = cards.map((c, i) =>
    createCard({ categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...c }, ctx),
  );
  await repos.cards.saveMany(saved);
  await store.getState().load();
  const first = saved[0];
  if (!first) throw new Error('no card');
  return { store, repos, first };
}

describe('completing and moving cards from the card box (part 6.4)', () => {
  it('completes an idea in Someday: done, on the done pile, with no gap on Today', async () => {
    const { store, repos, first: idea } = await setup({ categoryId: 'idea', tabId: 'someday' });
    const outcome = await store.getState().completeInBox(idea.id);
    expect(outcome?.completed).toBe(true);
    expect((await repos.cards.get(idea.id))?.status).toBe('done');
    const { table } = store.getState();
    expect(table.done).toEqual([idea.id]);
    expect(table.gaps).toEqual([]);
    expect(table.finished[idea.id]?.before.tabId).toBe('someday');
  });

  it('completes Saturday’s recurring card on Thursday as Saturday’s, and Undo brings it back', async () => {
    const {
      store,
      repos,
      first: card,
    } = await setup({
      categoryId: 'recurring',
      recurrence: saturdays,
      dueDate: localDate('2026-12-05'),
    });
    const outcome = await store.getState().completeInBox(card.id);
    expect((await repos.cards.get(card.id))?.dueDate).toBe('2026-12-12');
    expect((await repos.completions.forCard(card.id)).map((r) => [r.date, r.outcome])).toEqual([
      ['2026-12-05', 'completed'],
    ]);
    if (!outcome) throw new Error('no outcome');
    await store.getState().undoOnTable(outcome);
    expect((await repos.cards.get(card.id))?.dueDate).toBe('2026-12-05');
    expect(await repos.completions.forCard(card.id)).toEqual([]);
    expect(store.getState().table.done).toEqual([]);
  });

  it('a card completed from a folder goes back to that folder when put back', async () => {
    const { store, repos, first: idea } = await setup({ categoryId: 'idea', tabId: 'someday' });
    await store.getState().completeInBox(idea.id);
    await store.getState().putBackOnTable(idea.id);
    expect(await repos.cards.get(idea.id)).toMatchObject({ status: 'active', tabId: 'someday' });
  });

  it('moves a card to another folder with no skip recorded, and Undo puts it back', async () => {
    const { store, repos, first: card } = await setup({ tabId: 'nextMonth' });
    const change = await store.getState().moveInBox(card.id, { tabId: 'someday' });
    expect(await repos.cards.get(card.id)).toMatchObject({
      tabId: 'someday',
      filedOn: '2026-12-03',
    });
    expect(await repos.completions.forCard(card.id)).toEqual([]);
    expect(store.getState().table.skipped).toEqual([]);
    if (!change) throw new Error('no change');
    await store.getState().undoMoveInBox(change);
    expect((await repos.cards.get(card.id))?.tabId).toBe('nextMonth');
    expect(store.getState().cards.find((c) => c.id === card.id)?.tabId).toBe('nextMonth');
  });

  it('pulls a recurring card to an earlier day instead, with no skip, and Undo (D-102)', async () => {
    const {
      store,
      repos,
      first: card,
    } = await setup({
      categoryId: 'recurring',
      recurrence: saturdays,
      dueDate: localDate('2026-12-05'),
    });
    const change = await store.getState().moveInBox(card.id, { tabId: 'thu' });
    expect(await repos.cards.get(card.id)).toMatchObject({
      dueDate: '2026-12-03',
      pulledFrom: '2026-12-05',
    });
    expect(await repos.completions.forCard(card.id)).toEqual([]);
    // It is on Today now; done there, it counts as Saturday’s.
    await store.getState().completeOnTable(card.id);
    expect((await repos.completions.forCard(card.id)).map((r) => r.date)).toEqual(['2026-12-05']);
    if (!change) throw new Error('no change');
    await store.getState().undoMoveInBox(change);
    expect((await repos.cards.get(card.id))?.pulledFrom).toBeNull();
  });

  it('ignores a card that no longer exists', async () => {
    const { store } = await setup({});
    expect(await store.getState().completeInBox('gone')).toBeNull();
    expect(await store.getState().moveInBox('gone', { tabId: 'someday' })).toBeNull();
  });
});
