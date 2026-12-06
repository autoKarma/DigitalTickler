import { describe, expect, it } from 'vitest';
import { fixedClock } from '@domain/clock';
import {
  createCard,
  createCompletion,
  localDate as d,
  sequentialIds,
  type CardInput,
} from '@domain/model';
import type { Repositories } from '@data/repositories';
import { testCtx } from '../test/db';
import { testRepos } from '../test/store';
import { createAppStore } from './appStore';

async function open(repos: Repositories, now: string) {
  const store = createAppStore({
    clock: fixedClock(now),
    newId: sequentialIds('z'),
    connect: () => Promise.resolve(repos),
  });
  await store.getState().load();
  return store;
}

async function box(cards: Partial<CardInput>[], skipDays: string[] = []) {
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
  await repos.completions.saveMany(
    skipDays.map((day) =>
      createCompletion(
        { cardId: 'c0', date: d(day), outcome: 'skipped' },
        { clock: fixedClock(`${day}T09:00:00Z`), newId: sequentialIds(`r${day}`) },
      ),
    ),
  );
  await repos.meta.setLastOpened(d('2026-12-05'));
  return repos;
}

describe('"hard to start" in the store (part 9.3, D-170)', () => {
  it('asks on the third skip, remembers it asked, and waits for three more', async () => {
    const repos = await box([{ categoryId: 'recurring' }], ['2026-12-01', '2026-12-02']);
    const store = await open(repos, '2026-12-06T10:00:00');
    expect(await store.getState().askIfHardToStart('c0')).toBe(false);
    await repos.completions.saveMany([
      createCompletion(
        { cardId: 'c0', date: d('2026-12-06'), outcome: 'skipped' },
        { clock: fixedClock('2026-12-06T09:30:00Z'), newId: sequentialIds('r') },
      ),
    ]);
    expect(await store.getState().askIfHardToStart('c0')).toBe(true);
    expect((await repos.cards.get('c0'))?.nudgedAt).toBe('2026-12-06T10:00:00.000Z');
    expect(await store.getState().askIfHardToStart('c0')).toBe(false);
  });

  it('asks after the number of skips set in Settings, and never when it is off (D-171)', async () => {
    const repos = await box(
      [{ categoryId: 'oneTime', tabId: 'nextWeek' }],
      ['2026-12-01', '2026-12-02'],
    );
    const store = await open(repos, '2026-12-06T10:00:00');
    await store.getState().updateSettings({ hardToStart: { ask: false, afterSkips: 2 } });
    expect(await store.getState().askIfHardToStart('c0')).toBe(false);
    expect((await repos.cards.get('c0'))?.nudgedAt).toBeNull();
    await store.getState().updateSettings({ hardToStart: { ask: true, afterSkips: 2 } });
    expect(await store.getState().askIfHardToStart('c0')).toBe(true);
  });

  it('never asks about a daily card', async () => {
    const repos = await box([{ categoryId: 'daily' }], ['2026-12-01', '2026-12-02', '2026-12-03']);
    const store = await open(repos, '2026-12-06T10:00:00');
    expect(await store.getState().askIfHardToStart('c0')).toBe(false);
  });

  it('breaks a card into steps behind Next week, finishing it; Undo takes it all back', async () => {
    const repos = await box([{ title: 'Do taxes', tabId: 'nextWeek', filedOn: d('2026-11-30') }]);
    const store = await open(repos, '2026-12-06T10:00:00');
    const change = await store.getState().breakIntoSteps('c0', ['Find forms', 'Call accountant']);
    if (!change) throw new Error('no change');
    expect((await repos.cards.get('c0'))?.status).toBe('done');
    const steps = await Promise.all(change.steps.map((s) => repos.cards.get(s.id)));
    expect(steps.map((s) => [s?.title, s?.tabId])).toEqual([
      ['Find forms', 'nextWeek'],
      ['Call accountant', 'nextWeek'],
    ]);
    expect(store.getState().cards).toHaveLength(3);

    await store.getState().undoBreakIntoSteps(change);
    expect((await repos.cards.get('c0'))?.status).toBe('active');
    expect(await repos.cards.get(change.steps[0]?.id ?? '')).toBeUndefined();
    expect(store.getState().cards).toHaveLength(1);
  });

  it('with no steps, nothing changes', async () => {
    const repos = await box([{ title: 'Do taxes' }]);
    const store = await open(repos, '2026-12-06T10:00:00');
    expect(await store.getState().breakIntoSteps('c0', ['  '])).toBeNull();
  });

  it('a review that gives a card its third skip lists it on the summary', async () => {
    const repos = await box(
      [
        { title: 'Do taxes', tabId: 'nextWeek', filedOn: d('2026-11-01') },
        { tabId: 'nextWeek', filedOn: d('2026-11-01') },
      ],
      ['2026-11-20', '2026-11-27'],
    );
    const store = await open(repos, '2026-12-06T10:00:00');
    const summary = await store.getState().completeReview();
    expect(summary?.skipped.map((c) => c.id)).toEqual(['c0', 'c1']);
    expect(summary?.hardToStart.map((c) => c.id)).toEqual(['c0']);
    expect((await repos.cards.get('c0'))?.nudgedAt).not.toBeNull();
  });
});
