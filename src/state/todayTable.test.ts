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
    expect(await repos.meta.todayTable()).toMatchObject({
      date: '2026-12-03',
      gaps: ['c1'],
      done: ['c1'],
      skipped: [],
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
    await repos.meta.setTodayTable({
      date: d('2026-12-02'),
      gaps: ['c0'],
      done: ['c0'],
      skipped: [],
      finished: {},
      placed: {},
    });
    const again = await reopen(repos, '2026-12-03T08:00:00');
    expect(again.getState().table).toEqual({
      date: '2026-12-03',
      gaps: [],
      done: [],
      skipped: [],
      finished: {},
      placed: {},
    });
  });

  it('saves changed settings', async () => {
    const { store, repos } = await setup([]);
    await store.getState().updateSettings({ autoCondense: true });
    expect(store.getState().settings.autoCondense).toBe(true);
    expect((await repos.settings.get()).autoCondense).toBe(true);
  });
});

describe('putting finished cards back on Today (D-100)', () => {
  const THURSDAYS = {
    freq: 'weekly' as const,
    interval: 1,
    byWeekday: [4 as const],
    start: d('2026-11-05'),
    end: { type: 'never' as const },
  };
  const answers = async (repos: Repositories, id: string) =>
    (await repos.completions.forCard(id)).map((r) => `${r.date} ${r.outcome}`);
  const skippedPile = (store: Awaited<ReturnType<typeof setup>>['store']) =>
    view(store).skippedPile.map((c) => c.id);

  it('puts a completed daily card back: its record goes and it is in its slot again', async () => {
    const { store, repos } = await setup([{ categoryId: 'daily', dueDate: null }, {}]);
    await store.getState().loadMetrics(['c0']);
    await store.getState().completeOnTable('c0');
    expect(slotsOf(view(store))).toEqual(['(c0)', 'c1']);
    const change = await store.getState().putBackOnTable('c0');
    expect(change).not.toBeNull();
    expect(slotsOf(view(store))).toEqual(['c0', 'c1']);
    expect(view(store).pile).toEqual([]);
    expect(await answers(repos, 'c0')).toEqual([]);
    expect(store.getState().todayRecords).toEqual([]);
    expect(store.getState().metricsRecords.c0?.records).toEqual([]);
    expect((await repos.meta.todayTable())?.done).toEqual([]);
  });

  it('a card condensed away goes back to its place in the order', async () => {
    const { store } = await setup([{}, {}, {}]);
    await store.getState().completeOnTable('c1');
    await store.getState().condense();
    expect(slotsOf(view(store))).toEqual(['c0', 'c2']);
    await store.getState().putBackOnTable('c1');
    expect(slotsOf(view(store))).toEqual(['c0', 'c1', 'c2']);
  });

  it('puts a completed one-time card back: it is open again', async () => {
    const { store, repos } = await setup([{ dueDate: d('2026-12-01') }]);
    await store.getState().completeOnTable('c0');
    await store.getState().putBackOnTable('c0');
    expect(await repos.cards.get('c0')).toMatchObject({
      status: 'active',
      doneAt: null,
      dueDate: '2026-12-01',
    });
    expect(slotsOf(view(store))).toEqual(['c0']);
    expect(await answers(repos, 'c0')).toEqual([]);
  });

  it('puts a skipped one-time card back from the folder it was filed in', async () => {
    const { store, repos } = await setup([{}, {}]);
    await store.getState().moveOnTable('c0', { tabId: 'nextWeek' });
    expect(skippedPile(store)).toEqual(['c0']);
    await store.getState().putBackOnTable('c0');
    expect(await repos.cards.get('c0')).toMatchObject({ tabId: null, dueDate: '2026-12-03' });
    expect(slotsOf(view(store))).toEqual(['c0', 'c1']);
    expect(skippedPile(store)).toEqual([]);
    expect(await answers(repos, 'c0')).toEqual([]);
  });

  it('puts skipped daily and recurring cards back, and a recurring card moved to a date', async () => {
    const { store, repos } = await setup([
      { categoryId: 'daily', dueDate: null },
      { categoryId: 'recurring', recurrence: THURSDAYS },
      { categoryId: 'recurring', recurrence: THURSDAYS },
    ]);
    await store.getState().skipOnTable('c0');
    await store.getState().skipOnTable('c1');
    await store.getState().moveOnTable('c2', { date: d('2026-12-05') });
    expect(slotsOf(view(store))).toEqual([]);
    expect(skippedPile(store)).toEqual(['c0', 'c1', 'c2']);
    for (const id of ['c0', 'c1', 'c2']) await store.getState().putBackOnTable(id);
    expect(slotsOf(view(store))).toEqual(['c0', 'c1', 'c2']);
    expect(await repos.cards.get('c2')).toMatchObject({ dueDate: '2026-12-03', movedFrom: null });
    for (const id of ['c0', 'c1', 'c2']) expect(await answers(repos, id)).toEqual([]);
  });

  it('a moved recurring card done on its new day gets its earlier skip back', async () => {
    const { store: thursday, repos } = await setup([
      { categoryId: 'recurring', recurrence: THURSDAYS },
    ]);
    await thursday.getState().moveOnTable('c0', { date: d('2026-12-05') });
    const saturday = await reopen(repos, '2026-12-05T12:00:00Z');
    await saturday.getState().completeOnTable('c0');
    expect(await answers(repos, 'c0')).toEqual(['2026-12-03 completed']);
    await saturday.getState().putBackOnTable('c0');
    expect(await answers(repos, 'c0')).toEqual(['2026-12-03 skipped']);
    expect(saturday.getState().pastRecords.map((r) => `${r.date} ${r.outcome}`)).toEqual([
      '2026-12-03 skipped',
    ]);
    expect(saturday.getState().cards[0]).toMatchObject({
      dueDate: '2026-12-05',
      movedFrom: '2026-12-03',
    });
  });

  it('keeps later edits to the card', async () => {
    const { store, repos } = await setup([{}]);
    await store.getState().moveOnTable('c0', { tabId: 'nextWeek' });
    const card = store.getState().cards[0];
    if (!card) throw new Error('no card');
    await store.getState().saveEdits({ ...card, title: 'Renamed' });
    await store.getState().putBackOnTable('c0');
    expect(await repos.cards.get('c0')).toMatchObject({ title: 'Renamed', dueDate: '2026-12-03' });
  });

  it('can be put back after the app is reopened', async () => {
    const { store, repos } = await setup([{ categoryId: 'daily', dueDate: null }, {}]);
    await store.getState().skipOnTable('c0');
    await store.getState().completeOnTable('c1');
    const again = await reopen(repos, '2026-12-03T18:00:00');
    expect(skippedPile(again)).toEqual(['c0']);
    expect(view(again).pile.map((c) => c.id)).toEqual(['c1']);
    await again.getState().putBackOnTable('c0');
    await again.getState().putBackOnTable('c1');
    expect(slotsOf(view(again))).toEqual(['c0', 'c1']);
    expect(await answers(repos, 'c0')).toEqual([]);
    expect((await repos.cards.get('c1'))?.status).toBe('active');
  });

  it('Undo of putting back finishes the card again, in the same place on its pile', async () => {
    const { store, repos } = await setup([{}, {}, {}]);
    await store.getState().completeOnTable('c0');
    await store.getState().completeOnTable('c1');
    await store.getState().completeOnTable('c2');
    const change = await store.getState().putBackOnTable('c1');
    if (!change) throw new Error('no change');
    expect(view(store).pile.map((c) => c.id)).toEqual(['c0', 'c2']);
    await store.getState().undoPutBack(change);
    expect(view(store).pile.map((c) => c.id)).toEqual(['c0', 'c1', 'c2']);
    expect(slotsOf(view(store))).toEqual(['(c0)', '(c1)', '(c2)']);
    expect((await repos.cards.get('c1'))?.status).toBe('done');
    expect(await answers(repos, 'c1')).toEqual(['2026-12-03 completed']);
    expect(
      store
        .getState()
        .todayRecords.map((r) => r.cardId)
        .sort(),
    ).toEqual(['c0', 'c1', 'c2']);
    // And it can be put back again.
    expect(await store.getState().putBackOnTable('c1')).not.toBeNull();
  });

  it('Undo on the toast takes a card off the skipped pile too', async () => {
    const { store } = await setup([{ categoryId: 'daily', dueDate: null }]);
    const outcome = await store.getState().skipOnTable('c0');
    if (!outcome) throw new Error('no outcome');
    await store.getState().undoOnTable(outcome);
    expect(skippedPile(store)).toEqual([]);
    expect(store.getState().table.finished).toEqual({});
  });

  it('does nothing for a card that is not on a pile, or was deleted', async () => {
    const { store } = await setup([{}, {}]);
    expect(await store.getState().putBackOnTable('c0')).toBeNull();
    await store.getState().completeOnTable('c1');
    await store.getState().deleteCard('c1');
    expect(view(store).pile).toEqual([]);
    expect(await store.getState().putBackOnTable('c1')).toBeNull();
  });
});
