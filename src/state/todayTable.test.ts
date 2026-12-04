import { describe, expect, it } from 'vitest';
import { fixedClock } from '@domain/clock';
import { createCard, localDate as d, sequentialIds, type CardInput } from '@domain/model';
import type { Repositories } from '@data/repositories';
import { testCtx } from '../test/db';
import { testStore } from '../test/store';
import { createAppStore } from './appStore';
import { todayView } from './selectors';

/** A new store on the same database, as when the app is opened again. */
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
async function setup(cards: Partial<CardInput>[], settings = {}) {
  const env = await testStore({ firstRunDone: true, ...settings });
  const ctx = testCtx();
  const saved = cards.map((input, i) => ({
    ...createCard(
      {
        categoryId: 'oneTime',
        title: `Card ${String(i)}`,
        status: 'active',
        dueDate: d('2026-12-03'),
        ...input,
      },
      ctx,
    ),
    id: `c${String(i)}`,
    createdAt: `2026-12-01T0${String(i)}:00:00.000Z`,
  }));
  for (const card of saved) await env.repos.cards.save(card);
  await env.store.getState().load();
  return { ...env, saved };
}

function view(store: Awaited<ReturnType<typeof setup>>['store']) {
  const s = store.getState();
  return todayView(s.settings, s.categories, s.cards, s.todayRecords, s.table, s.today);
}

const slotsOf = (v: ReturnType<typeof todayView>) =>
  v.slots.map((slot) => (slot.gap ? `(${slot.card.id})` : slot.card.id));

describe('the Today table in the store', () => {
  it('completes a card: it is recorded, leaves a gap and goes on the pile', async () => {
    const { store, repos } = await setup([{}, {}, {}]);
    const outcome = await store.getState().completeOnTable('c1');
    expect(outcome?.after.status).toBe('done');
    expect(slotsOf(view(store))).toEqual(['c0', '(c1)', 'c2']);
    expect(view(store).pile.map((c) => c.id)).toEqual(['c1']);
    expect(view(store).hasGaps).toBe(true);
    // Saved: the card, its record and the table.
    expect((await repos.cards.get('c1'))?.status).toBe('done');
    expect((await repos.completions.forCard('c1')).map((r) => r.outcome)).toEqual(['completed']);
    expect(await repos.meta.todayTable()).toEqual({
      date: '2026-12-03',
      gaps: ['c1'],
      done: ['c1'],
    });
  });

  it('keeps the gaps and the pile after the app is reopened', async () => {
    const { store, repos } = await setup([{}, {}]);
    await store.getState().completeOnTable('c0');
    const again = await reopen(repos, '2026-12-03T18:00:00');
    expect(slotsOf(view(again))).toEqual(['(c0)', 'c1']);
  });

  it('closes up instead of leaving a gap when auto-condense is on', async () => {
    const { store } = await setup([{}, {}], { autoCondense: true });
    await store.getState().completeOnTable('c0');
    expect(slotsOf(view(store))).toEqual(['c1']);
    expect(view(store).pile.map((c) => c.id)).toEqual(['c0']);
    expect(view(store).hasGaps).toBe(false);
  });

  it('condenses: gaps close and the pile stays', async () => {
    const { store, repos } = await setup([{}, {}]);
    await store.getState().completeOnTable('c0');
    await store.getState().condense();
    expect(slotsOf(view(store))).toEqual(['c1']);
    expect(view(store).pile.map((c) => c.id)).toEqual(['c0']);
    expect((await repos.meta.todayTable())?.gaps).toEqual([]);
  });

  it('undoes a completion: the card, its record and its slot come back', async () => {
    const { store, repos } = await setup([{}, {}]);
    const outcome = await store.getState().completeOnTable('c0');
    if (!outcome) throw new Error('no outcome');
    await store.getState().undoOnTable(outcome);
    expect(slotsOf(view(store))).toEqual(['c0', 'c1']);
    expect(view(store).pile).toEqual([]);
    expect(await repos.completions.forCard('c0')).toEqual([]);
    expect((await repos.cards.get('c0'))?.status).toBe('active');
  });

  it('skips a daily card: it leaves the table with no gap, and comes back on Undo', async () => {
    const { store, repos } = await setup([{ categoryId: 'daily', dueDate: null }, {}]);
    const outcome = await store.getState().skipOnTable('c0');
    expect(slotsOf(view(store))).toEqual(['c1']);
    expect(view(store).pile).toEqual([]);
    expect((await repos.completions.forCard('c0')).map((r) => r.outcome)).toEqual(['skipped']);
    if (!outcome) throw new Error('no outcome');
    await store.getState().undoOnTable(outcome);
    expect(slotsOf(view(store))).toEqual(['c0', 'c1']);
  });

  it('completes a daily card: it stays active and its slot is a gap', async () => {
    const { store } = await setup([{ categoryId: 'daily', dueDate: null }]);
    const outcome = await store.getState().completeOnTable('c0');
    expect(outcome?.after.status).toBe('active');
    expect(slotsOf(view(store))).toEqual(['(c0)']);
  });

  it('reschedules a skipped one-time card at once, with no gap', async () => {
    const { store, repos } = await setup([{}, {}]);
    await store.getState().moveOnTable('c0', { tabId: 'nextWeek' });
    expect(slotsOf(view(store))).toEqual(['c1']);
    expect(await repos.cards.get('c0')).toMatchObject({
      tabId: 'nextWeek',
      dueDate: null,
      needsReschedule: false,
    });
    expect((await repos.completions.forCard('c0')).map((r) => r.outcome)).toEqual(['skipped']);
  });

  it('moves a project off the table with no skip, and no gap', async () => {
    const { store, repos } = await setup([{ categoryId: 'project' }, {}]);
    await store.getState().moveOnTable('c0', { tabId: 'someday' });
    expect(slotsOf(view(store))).toEqual(['c1']);
    expect(await repos.cards.get('c0')).toMatchObject({ tabId: 'someday', dueDate: null });
    expect(await repos.completions.forCard('c0')).toEqual([]);
  });

  it('a recurring card moved before its next day and done there replaces the skip (D-091)', async () => {
    const thursdays = {
      freq: 'weekly' as const,
      interval: 1,
      byWeekday: [4 as const],
      start: d('2026-11-05'),
      end: { type: 'never' as const },
    };
    const { store: thursday, repos } = await setup([
      { categoryId: 'recurring', recurrence: thursdays },
    ]);
    await thursday.getState().moveOnTable('c0', { date: d('2026-12-05') });
    const answers = async () =>
      (await repos.completions.forCard('c0')).map((r) => `${r.date} ${r.outcome}`);
    expect(await answers()).toEqual(['2026-12-03 skipped']);

    const saturday = await reopen(repos, '2026-12-05T12:00:00Z');
    const outcome = await saturday.getState().completeOnTable('c0');
    expect(await answers()).toEqual(['2026-12-03 completed']);
    expect(outcome?.removed.map((r) => r.outcome)).toEqual(['skipped']);
    expect(saturday.getState().pastRecords.map((r) => `${r.date} ${r.outcome}`)).toEqual([
      '2026-12-03 completed',
    ]);
    expect(saturday.getState().cards[0]).toMatchObject({ dueDate: '2026-12-10', movedFrom: null });

    if (outcome) await saturday.getState().undoOnTable(outcome);
    expect(await answers()).toEqual(['2026-12-03 skipped']);
    expect(saturday.getState().pastRecords.map((r) => `${r.date} ${r.outcome}`)).toEqual([
      '2026-12-03 skipped',
    ]);
    expect(saturday.getState().cards[0]).toMatchObject({
      dueDate: '2026-12-05',
      movedFrom: '2026-12-03',
    });
  });

  it('ignores a card it does not know', async () => {
    const { store } = await setup([]);
    expect(await store.getState().completeOnTable('nope')).toBeNull();
  });

  it('starts a clean table on a new day', async () => {
    const { repos } = await setup([{ categoryId: 'daily', dueDate: null }]);
    await repos.meta.setTodayTable({ date: d('2026-12-02'), gaps: ['c0'], done: ['c0'] });
    const again = await reopen(repos, '2026-12-03T08:00:00');
    expect(again.getState().table).toEqual({ date: '2026-12-03', gaps: [], done: [] });
  });

  it('saves changed settings', async () => {
    const { store, repos } = await setup([]);
    await store.getState().updateSettings({ autoCondense: true });
    expect(store.getState().settings.autoCondense).toBe(true);
    expect((await repos.settings.get()).autoCondense).toBe(true);
  });
});
