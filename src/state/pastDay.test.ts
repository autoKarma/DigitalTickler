/** Changing a past day's marks from Today (part 13.7, D-203). */
import { describe, expect, it } from 'vitest';
import { fixedClock } from '@domain/clock';
import { pastDay } from '@domain/advance';
import { createCard, localDate as d, sequentialIds, type CardInput } from '@domain/model';
import type { Repositories } from '@data/repositories';
import { testCtx } from '../test/db';
import { testRepos } from '../test/store';
import { createAppStore } from './appStore';
import { todayView } from './selectors';

async function open(repos: Repositories, now: string) {
  const store = createAppStore({
    clock: fixedClock(now),
    newId: sequentialIds('z'),
    connect: () => Promise.resolve(repos),
  });
  await store.getState().load();
  return store;
}

async function box(cards: Partial<CardInput>[]) {
  const repos = await testRepos();
  await repos.settings.save({ ...(await repos.settings.get()), firstRunDone: true });
  await repos.cards.saveMany(
    cards.map((input, i) => ({
      ...createCard(
        { categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...input },
        testCtx(),
      ),
      id: `c${String(i)}`,
    })),
  );
  await repos.meta.setLastOpened(d('2026-12-07'));
  return repos;
}

type Store = Awaited<ReturnType<typeof open>>;
const YESTERDAY = d('2026-12-06');
const dayOf = (store: Store, date = YESTERDAY) => {
  const s = store.getState();
  const day = pastDay({
    cards: s.cards,
    categories: s.categories,
    records: s.pastRecords,
    date,
    today: s.today,
  });
  const ids = (list: readonly { id: string }[]) => list.map((c) => c.id);
  return { done: ids(day.done), skipped: ids(day.skipped), unmarked: ids(day.unmarked) };
};
const onTable = (store: Store) => {
  const s = store.getState();
  return todayView(s.settings, s.categories, s.cards, s.todayRecords, s.table, s.today).slots.map(
    (slot) => slot.card.id,
  );
};

describe('changing a past day (13.7)', () => {
  it('marks a daily card done, then skipped, then clears it, saved and undoable', async () => {
    const repos = await box([{ categoryId: 'daily', filedOn: d('2026-12-01') }]);
    const store = await open(repos, '2026-12-07T09:00:00');
    const item = { cardId: 'c0', date: YESTERDAY };
    expect(dayOf(store).unmarked).toEqual(['c0']);

    await store.getState().changePastDay(item, 'completed');
    expect(dayOf(store).done).toEqual(['c0']);
    const skip = await store.getState().changePastDay(item, 'skipped');
    expect(dayOf(store)).toMatchObject({ done: [], skipped: ['c0'] });
    expect((await repos.completions.forCardOn('c0', YESTERDAY)).map((r) => r.outcome)).toEqual([
      'skipped',
    ]);

    const clear = await store.getState().changePastDay(item, 'cleared');
    expect(dayOf(store)).toEqual({ done: [], skipped: [], unmarked: ['c0'] });
    expect(await repos.completions.forCardOn('c0', YESTERDAY)).toEqual([]);

    if (!clear || !skip) throw new Error('no change');
    await store.getState().undoCatchUp(clear);
    expect(dayOf(store).skipped).toEqual(['c0']);
    // Today's records are untouched.
    expect(store.getState().todayRecords).toEqual([]);
  });

  it('puts a one-time card no longer done back on today’s table, and Undo takes it off', async () => {
    const repos = await box([{ categoryId: 'oneTime', dueDate: YESTERDAY }]);
    const store = await open(repos, '2026-12-07T09:00:00');
    const item = { cardId: 'c0', date: YESTERDAY };
    await store.getState().changePastDay(item, 'completed');
    expect(store.getState().cards[0]?.status).toBe('done');
    expect(onTable(store)).toEqual([]);

    const cleared = await store.getState().changePastDay(item, 'cleared');
    expect(store.getState().cards[0]).toMatchObject({ status: 'active', doneAt: null });
    expect((await repos.cards.get('c0'))?.status).toBe('active');
    expect(onTable(store)).toEqual(['c0']);

    if (!cleared) throw new Error('no change');
    await store.getState().undoCatchUp(cleared);
    expect(store.getState().cards[0]?.status).toBe('done');
    expect(onTable(store)).toEqual([]);
  });

  it('skips a one-time card to a later day, the skip on the past day', async () => {
    const repos = await box([{ categoryId: 'oneTime', dueDate: YESTERDAY }]);
    const store = await open(repos, '2026-12-07T09:00:00');
    await store.getState().changePastDay(
      { cardId: 'c0', date: YESTERDAY },
      {
        skipTo: { date: d('2026-12-10') },
      },
    );
    expect(store.getState().cards[0]?.dueDate).toBe('2026-12-10');
    expect(dayOf(store).skipped).toEqual(['c0']);
    expect(onTable(store)).toEqual([]);
  });
});
