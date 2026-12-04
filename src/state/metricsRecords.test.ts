import { describe, expect, it } from 'vitest';
import {
  createCard,
  createCompletion,
  localDate as d,
  type CardInput,
  type CompletionOutcome,
} from '@domain/model';
import { testCtx } from '../test/db';
import { testStore } from '../test/store';

// Thursday, Dec 3 2026.
async function setup(cards: Partial<CardInput>[], settings = {}) {
  const env = await testStore({ firstRunDone: true, ...settings });
  const ctx = testCtx();
  const saved = cards.map((input, i) => ({
    ...createCard(
      {
        categoryId: 'daily',
        title: `Card ${String(i)}`,
        status: 'active',
        filedOn: d('2026-11-20'),
        ...input,
      },
      ctx,
    ),
    id: `c${String(i)}`,
  }));
  for (const card of saved) await env.repos.cards.save(card);
  return env;
}

let n = 0;
function rec(cardId: string, date: string, outcome: CompletionOutcome = 'completed') {
  n += 1;
  return {
    ...createCompletion({ cardId, date: d(date), outcome }, testCtx()),
    id: `r${String(n)}`,
  };
}

const dates = (list: { date: string }[] | undefined) => list?.map((r) => r.date).sort();

describe('metrics records in the store', () => {
  it("loads only the records of each card's period, in one go", async () => {
    const { store, repos } = await setup([
      {},
      { categoryId: 'oneTime', filedOn: null, dueDate: d('2026-12-10') },
      { categoryId: 'idea', filedOn: null },
    ]);
    await repos.completions.saveMany([
      rec('c0', '2026-11-30'),
      rec('c0', '2026-12-01'),
      rec('c0', '2026-12-02', 'skipped'),
      rec('c1', '2026-10-01', 'skipped'),
    ]);
    await store.getState().load();
    const s = store.getState();
    await Promise.all([s.loadMetrics(['c0']), s.loadMetrics(['c1', 'c2', 'missing'])]);
    const loaded = store.getState().metricsRecords;
    expect(loaded.c0?.from).toBe('2026-12-01');
    expect(dates(loaded.c0?.records)).toEqual(['2026-12-01', '2026-12-02']);
    // A one-time card counts all its skips; an idea has no metrics.
    expect(loaded.c1).toEqual({ from: null, records: [expect.objectContaining({ id: 'r4' })] });
    expect(Object.keys(loaded).sort()).toEqual(['c0', 'c1']);
  });

  it("doesn't read again once the records are loaded", async () => {
    const { store } = await setup([{}]);
    await store.getState().load();
    await store.getState().loadMetrics(['c0']);
    const first = store.getState().metricsRecords;
    await store.getState().loadMetrics(['c0']);
    expect(store.getState().metricsRecords).toBe(first);
  });

  it('reads further back when the period grows (a yearly reset)', async () => {
    const { store, repos } = await setup([{}]);
    await repos.completions.saveMany([rec('c0', '2026-11-25'), rec('c0', '2026-12-02')]);
    await store.getState().load();
    await store.getState().loadMetrics(['c0']);
    expect(dates(store.getState().metricsRecords.c0?.records)).toEqual(['2026-12-02']);
    await store.getState().updateSettings({
      metrics: { ...store.getState().settings.metrics, resetInterval: 'year' },
    });
    await store.getState().loadMetrics(['c0']);
    expect(store.getState().metricsRecords.c0?.from).toBe('2026-01-01');
    expect(dates(store.getState().metricsRecords.c0?.records)).toEqual([
      '2026-11-25',
      '2026-12-02',
    ]);
  });

  it('keeps loaded records up to date on Today, and on Undo', async () => {
    const { store } = await setup([{}, {}]);
    await store.getState().load();
    await store.getState().loadMetrics(['c0']);
    const outcome = await store.getState().completeOnTable('c0');
    expect(store.getState().metricsRecords.c0?.records.map((r) => r.outcome)).toEqual([
      'completed',
    ]);
    // A card whose records aren't loaded stays unloaded.
    await store.getState().skipOnTable('c1');
    expect(store.getState().metricsRecords.c1).toBeUndefined();
    if (!outcome) throw new Error('no outcome');
    await store.getState().undoOnTable(outcome);
    expect(store.getState().metricsRecords.c0?.records).toEqual([]);
  });

  it('keeps loaded records up to date in catch-up, and on Undo', async () => {
    const { store } = await setup([{}]);
    await store.getState().load();
    await store.getState().loadMetrics(['c0']);
    const change = await store
      .getState()
      .answerCatchUp({ cardId: 'c0', date: d('2026-12-01') }, 'skipped');
    expect(store.getState().metricsRecords.c0?.records.map((r) => r.outcome)).toEqual(['skipped']);
    const again = await store
      .getState()
      .answerCatchUp({ cardId: 'c0', date: d('2026-12-01') }, 'completed');
    expect(store.getState().metricsRecords.c0?.records.map((r) => r.outcome)).toEqual([
      'completed',
    ]);
    if (!change || !again) throw new Error('no change');
    await store.getState().undoCatchUp(again);
    expect(store.getState().metricsRecords.c0?.records.map((r) => r.outcome)).toEqual(['skipped']);
  });

  it("forgets a deleted card's records and reloads them when it's restored", async () => {
    const { store, repos } = await setup([{}]);
    await repos.completions.saveMany([rec('c0', '2026-12-02')]);
    await store.getState().load();
    await store.getState().loadMetrics(['c0']);
    const deleted = await store.getState().deleteCard('c0');
    expect(store.getState().metricsRecords.c0).toBeUndefined();
    if (!deleted) throw new Error('not deleted');
    await store.getState().restoreCard(deleted);
    await store.getState().loadMetrics(['c0']);
    expect(dates(store.getState().metricsRecords.c0?.records)).toEqual(['2026-12-02']);
  });

  it('reads again when a change lands during the read', async () => {
    const { store } = await setup([{}]);
    await store.getState().load();
    const loading = store.getState().loadMetrics(['c0']);
    await store.getState().completeOnTable('c0');
    await loading;
    expect(store.getState().metricsRecords.c0?.records.map((r) => r.outcome)).toEqual([
      'completed',
    ]);
  });
});
