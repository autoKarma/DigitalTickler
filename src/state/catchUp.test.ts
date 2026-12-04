import { describe, expect, it } from 'vitest';
import { fixedClock } from '@domain/clock';
import { emptyTable } from '@domain/advance';
import {
  createCard,
  localDate as d,
  sequentialIds,
  type CardInput,
  type RecurrenceRule,
} from '@domain/model';
import type { Repositories } from '@data/repositories';
import { testCtx } from '../test/db';
import { testRepos } from '../test/store';
import { createAppStore } from './appStore';
import { pendingCatchUp, todayView } from './selectors';

/** Opens the app on the given database at `now`. */
async function open(repos: Repositories, now: string) {
  const clock = fixedClock(now);
  const store = createAppStore({
    clock,
    newId: sequentialIds('z'),
    connect: () => Promise.resolve(repos),
  });
  await store.getState().load();
  return { store, clock };
}

async function box(cards: Partial<CardInput>[], lastOpened: string | null) {
  const repos = await testRepos();
  await repos.settings.save({ ...(await repos.settings.get()), firstRunDone: true });
  const saved = cards.map((input, i) => ({
    ...createCard(
      { categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...input },
      testCtx(),
    ),
    id: `c${String(i)}`,
  }));
  await repos.cards.saveMany(saved);
  if (lastOpened !== null) await repos.meta.setLastOpened(d(lastOpened));
  return repos;
}

const pending = (store: Awaited<ReturnType<typeof open>>['store']) =>
  pendingCatchUp(store.getState()).map((i) => `${i.cardId} ${i.date}`);

const weekly: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [1, 4],
  start: d('2026-11-02'),
  end: { type: 'never' },
};

describe('a new day in the store (rollover, WL 8.8)', () => {
  it('the very first open offers nothing to catch up and remembers the day', async () => {
    const repos = await box([{ categoryId: 'daily', filedOn: d('2026-11-01') }], null);
    const { store } = await open(repos, '2026-12-03T09:00:00');
    expect(pending(store)).toEqual([]);
    expect(await repos.meta.lastOpened()).toBe('2026-12-03');
    expect(await repos.meta.catchUpFrom()).toBe('2026-12-03');
  });

  it('moves recurring cards on, saves them, and offers the missed days', async () => {
    const repos = await box(
      [
        { categoryId: 'daily', filedOn: d('2026-12-01') },
        {
          categoryId: 'recurring',
          recurrence: weekly,
          dueDate: d('2026-12-03'),
          filedOn: d('2026-11-02'),
        },
        { categoryId: 'oneTime', dueDate: d('2026-12-04') },
      ],
      '2026-12-03',
    );
    await repos.meta.setCatchUpFrom(d('2026-12-03'));
    const { store } = await open(repos, '2026-12-05T09:00:00');
    expect((await repos.cards.get('c1'))?.dueDate).toBe('2026-12-07');
    expect(store.getState().cards.find((c) => c.id === 'c1')?.dueDate).toBe('2026-12-07');
    expect(await repos.meta.lastOpened()).toBe('2026-12-05');
    expect(pending(store)).toEqual([
      'c0 2026-12-03',
      'c1 2026-12-03',
      'c0 2026-12-04',
      'c2 2026-12-04',
    ]);
  });

  it('the overdue one-time card stays on Today as well (D-061, D-084)', async () => {
    const repos = await box([{ categoryId: 'oneTime', dueDate: d('2026-12-04') }], '2026-12-04');
    const { store } = await open(repos, '2026-12-05T09:00:00');
    const s = store.getState();
    const view = todayView(s.settings, s.categories, s.cards, s.todayRecords, s.table, s.today);
    expect(view.slots.map((slot) => slot.card.id)).toEqual(['c0']);
  });

  it('records a past day, can change the answer, and clears it', async () => {
    const repos = await box([{ categoryId: 'daily', filedOn: d('2026-12-03') }], '2026-12-04');
    const { store } = await open(repos, '2026-12-05T09:00:00');
    const item = { cardId: 'c0', date: d('2026-12-04') };
    await store.getState().answerCatchUp(item, 'completed');
    expect(pending(store)).toEqual(['c0 2026-12-03']);
    await store.getState().answerCatchUp(item, 'skipped');
    const records = await repos.completions.forCardOn('c0', d('2026-12-04'));
    expect(records.map((r) => r.outcome)).toEqual(['skipped']);
    expect(store.getState().pastRecords.map((r) => r.outcome)).toEqual(['skipped']);
    // Answers for past days never go on today's pile or today's records.
    expect(store.getState().todayRecords).toEqual([]);
    expect(store.getState().table.done).toEqual([]);
    await store.getState().answerCatchUp(item, null);
    expect(await repos.completions.forCardOn('c0', d('2026-12-04'))).toEqual([]);
    expect(pending(store)).toEqual(['c0 2026-12-03', 'c0 2026-12-04']);
  });

  it('marks several past items at once, with one Undo for all (part 5.4)', async () => {
    const repos = await box(
      [
        { categoryId: 'daily', filedOn: d('2026-12-04') },
        { categoryId: 'daily', filedOn: d('2026-12-04') },
      ],
      '2026-12-04',
    );
    const { store } = await open(repos, '2026-12-05T09:00:00');
    expect(pending(store)).toEqual(['c0 2026-12-04', 'c1 2026-12-04']);
    const items = ['c0', 'c1'].map((cardId) => ({ cardId, date: d('2026-12-04') }));
    const changes = await store.getState().answerAllCatchUp(items, 'skipped');
    expect(changes).toHaveLength(2);
    expect(pending(store)).toEqual([]);
    expect(store.getState().pastRecords.map((r) => r.outcome)).toEqual(['skipped', 'skipped']);
    await store.getState().undoAllCatchUp(changes);
    expect(pending(store)).toEqual(['c0 2026-12-04', 'c1 2026-12-04']);
    expect(await repos.completions.forCard('c1')).toEqual([]);
  });

  it('a one-time card marked done in catch-up leaves Today; clearing it brings it back', async () => {
    const repos = await box([{ categoryId: 'oneTime', dueDate: d('2026-12-04') }], '2026-12-04');
    const { store } = await open(repos, '2026-12-05T09:00:00');
    const item = { cardId: 'c0', date: d('2026-12-04') };
    await store.getState().answerCatchUp(item, 'completed');
    expect((await repos.cards.get('c0'))?.status).toBe('done');
    expect(pending(store)).toEqual([]);
    await store.getState().answerCatchUp(item, null);
    expect((await repos.cards.get('c0'))?.status).toBe('active');
    expect(pending(store)).toEqual(['c0 2026-12-04']);
  });

  it('Undo takes back an answer, putting back the one it replaced', async () => {
    const repos = await box([{ categoryId: 'daily', filedOn: d('2026-12-03') }], '2026-12-04');
    const { store } = await open(repos, '2026-12-05T09:00:00');
    const item = { cardId: 'c0', date: d('2026-12-04') };
    await store.getState().answerCatchUp(item, 'completed');
    const change = await store.getState().answerCatchUp(item, 'skipped');
    if (!change) throw new Error('no change');
    expect(change.removed.map((r) => r.outcome)).toEqual(['completed']);
    await store.getState().undoCatchUp(change);
    expect(
      (await repos.completions.forCardOn('c0', d('2026-12-04'))).map((r) => r.outcome),
    ).toEqual(['completed']);
    expect(store.getState().pastRecords.map((r) => r.outcome)).toEqual(['completed']);
  });

  it('refiles a missed one-time card: off Today, skip dated the day it was due, with Undo', async () => {
    const repos = await box([{ categoryId: 'oneTime', dueDate: d('2026-12-04') }], '2026-12-04');
    const { store } = await open(repos, '2026-12-05T09:00:00');
    const item = { cardId: 'c0', date: d('2026-12-04') };
    const change = await store.getState().moveFromCatchUp(item, { date: d('2026-12-09') });
    if (!change) throw new Error('no change');
    expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-09');
    expect(await repos.completions.forCard('c0')).toMatchObject([
      { date: '2026-12-04', outcome: 'skipped' },
    ]);
    expect(pending(store)).toEqual([]);
    await store.getState().undoCatchUp(change);
    expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-04');
    expect(await repos.completions.forCard('c0')).toEqual([]);
    expect(pending(store)).toEqual(['c0 2026-12-04']);
    expect(
      await store
        .getState()
        .moveFromCatchUp({ cardId: 'ghost', date: item.date }, { tabId: 'nextWeek' }),
    ).toBeNull();
  });

  it('completing the card on Today resolves its catch-up entry too', async () => {
    const repos = await box([{ categoryId: 'oneTime', dueDate: d('2026-12-04') }], '2026-12-04');
    const { store } = await open(repos, '2026-12-05T09:00:00');
    await store.getState().completeOnTable('c0');
    expect(pending(store)).toEqual([]);
  });

  it('ignores answers for cards it does not know', async () => {
    const repos = await box([], '2026-12-04');
    const { store } = await open(repos, '2026-12-05T09:00:00');
    await store.getState().answerCatchUp({ cardId: 'ghost', date: d('2026-12-04') }, 'completed');
    expect(store.getState().pastRecords).toEqual([]);
  });

  it('finishing catch-up leaves the rest blank, not offered again on later days', async () => {
    const repos = await box([{ categoryId: 'daily', filedOn: d('2026-12-01') }], '2026-12-03');
    const { store } = await open(repos, '2026-12-05T09:00:00');
    expect(pending(store)).toHaveLength(4);
    const previous = await store.getState().finishCatchUp();
    expect(previous).toBeNull();
    expect(pending(store)).toEqual([]);
    await store.getState().undoFinishCatchUp(previous);
    expect(pending(store)).toHaveLength(4);
    expect(await store.getState().finishCatchUp()).toBe('2026-11-28');
    expect(pending(store)).toEqual([]);
    expect(await repos.meta.catchUpFrom()).toBe('2026-12-05');
    expect(await repos.completions.forCard('c0')).toEqual([]);

    const next = await open(repos, '2026-12-07T09:00:00');
    expect(pending(next.store)).toEqual(['c0 2026-12-05', 'c0 2026-12-06']);
  });

  it('unfinished catch-up is still offered when the app is opened again', async () => {
    const repos = await box([{ categoryId: 'daily', filedOn: d('2026-12-03') }], '2026-12-03');
    await repos.meta.setCatchUpFrom(d('2026-12-03'));
    await open(repos, '2026-12-05T09:00:00');
    const later = await open(repos, '2026-12-06T09:00:00');
    expect(pending(later.store)).toEqual(['c0 2026-12-03', 'c0 2026-12-04', 'c0 2026-12-05']);
  });

  it('refreshDay starts the new day when the app was left open past midnight', async () => {
    const repos = await box(
      [
        { categoryId: 'daily', filedOn: d('2026-12-01') },
        {
          categoryId: 'recurring',
          recurrence: weekly,
          dueDate: d('2026-12-03'),
          filedOn: d('2026-11-02'),
        },
      ],
      '2026-12-03',
    );
    await repos.meta.setCatchUpFrom(d('2026-12-03'));
    const { store, clock } = await open(repos, '2026-12-03T23:50:00');
    await store.getState().completeOnTable('c0');
    expect(store.getState().table.done).toEqual(['c0']);

    await store.getState().refreshDay(); // same day: nothing changes
    expect(store.getState().today).toBe('2026-12-03');

    clock.set('2026-12-04T00:05:00');
    await Promise.all([store.getState().refreshDay(), store.getState().refreshDay()]);
    const s = store.getState();
    expect(s.today).toBe('2026-12-04');
    expect(s.table).toEqual(emptyTable(d('2026-12-04')));
    expect(s.todayRecords).toEqual([]);
    expect(s.pastRecords.map((r) => `${r.cardId} ${r.date}`)).toEqual(['c0 2026-12-03']);
    // The recurring card missed Thursday: it moves on to Monday and Thursday is offered.
    expect(s.cards.find((c) => c.id === 'c1')?.dueDate).toBe('2026-12-07');
    expect(pending(store)).toEqual(['c1 2026-12-03']);
  });

  it('refreshDay does nothing before the app has loaded', async () => {
    const repos = await box([], null);
    const store = createAppStore({
      clock: fixedClock('2026-12-04T00:05:00'),
      newId: sequentialIds('z'),
      connect: () => Promise.resolve(repos),
    });
    await store.getState().refreshDay();
    expect(store.getState().status).toBe('idle');
  });

  it('season skips from the rollover are saved', async () => {
    const repos = await box(
      [
        {
          categoryId: 'oneTime',
          tabId: 'fall',
          filedOn: d('2026-09-01'),
          reviewKeptOn: d('2026-11-15'),
        },
      ],
      '2026-11-30',
    );
    await open(repos, '2026-12-01T09:00:00');
    const records = await repos.completions.forCard('c0');
    expect(records).toMatchObject([{ date: '2026-11-30', outcome: 'skipped' }]);
  });
});
