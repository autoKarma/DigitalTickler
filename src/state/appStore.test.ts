import { describe, expect, it, vi } from 'vitest';
import { fixedClock } from '@domain/clock';
import { createCard, createCompletion, localDate, sequentialIds } from '@domain/model';
import { testCtx } from '../test/db';
import { testRepos, testStore } from '../test/store';
import { createAppStore } from './appStore';

describe('app store', () => {
  it('starts idle with default settings and today from the clock', async () => {
    const { store } = await testStore({}, '2026-12-31T23:30:00');
    const state = store.getState();
    expect(state.status).toBe('idle');
    expect(state.settings.firstRunDone).toBe(false);
    expect(state.today).toBe('2026-12-31');
  });

  it('loads settings, categories and cards from the database', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await repos.cards.save(createCard({ categoryId: 'oneTime', title: 'Call mom' }, testCtx()));
    const loading = store.getState().load();
    expect(store.getState().status).toBe('loading');
    await loading;
    const state = store.getState();
    expect(state.status).toBe('ready');
    expect(state.settings.firstRunDone).toBe(true);
    expect(state.categories.map((c) => c.id)).toEqual([
      'daily',
      'recurring',
      'oneTime',
      'idea',
      'project',
    ]);
    expect(state.cards.map((c) => c.title)).toEqual(['Call mom']);
  });

  it('connects only once, however often load is called', async () => {
    const repos = await testRepos();
    const connect = vi.fn(() => Promise.resolve(repos));
    const store = createAppStore({
      clock: fixedClock('2026-12-03T12:00:00'),
      newId: sequentialIds('s'),
      connect,
    });
    await Promise.all([store.getState().load(), store.getState().load()]);
    await store.getState().load();
    expect(connect).toHaveBeenCalledTimes(1);
    expect(store.getState().status).toBe('ready');
  });

  it('reports a failure to open, and can try again', async () => {
    const repos = await testRepos();
    const connect = vi
      .fn<() => Promise<typeof repos>>()
      .mockRejectedValueOnce(new Error('blocked'))
      .mockResolvedValueOnce(repos);
    const store = createAppStore({
      clock: fixedClock('2026-12-03T12:00:00'),
      newId: sequentialIds('s'),
      connect,
    });
    await store.getState().load();
    expect(store.getState()).toMatchObject({ status: 'error', error: 'blocked' });
    await store.getState().load();
    expect(store.getState()).toMatchObject({ status: 'ready', error: null });
  });

  it('describes failures that are not errors', async () => {
    const store = createAppStore({
      clock: fixedClock('2026-12-03T12:00:00'),
      newId: sequentialIds('s'),
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      connect: () => Promise.reject('no storage'),
    });
    await store.getState().load();
    expect(store.getState().error).toBe('no storage');
  });

  it('shows a settings change at once and saves it (part 4.3)', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const metrics = { ...store.getState().settings.metrics, display: 'percent' as const };
    const saving = store.getState().updateSettings({ metrics });
    expect(store.getState().settings.metrics.display).toBe('percent');
    await saving;
    expect((await repos.settings.get()).metrics.display).toBe('percent');
  });

  it('saves the first-run choice so it survives a restart', async () => {
    const { store, repos } = await testStore();
    await store.getState().load();
    await store.getState().finishFirstRun('daysSeasons');
    expect(store.getState().settings).toMatchObject({ mode: 'daysSeasons', firstRunDone: true });
    expect(await repos.settings.get()).toMatchObject({ mode: 'daysSeasons', firstRunDone: true });

    const restarted = createAppStore({
      clock: fixedClock('2026-12-04T08:00:00'),
      newId: sequentialIds('s'),
      connect: () => Promise.resolve(repos),
    });
    await restarted.getState().load();
    expect(restarted.getState().settings.firstRunDone).toBe(true);
  });

  it('leaves the store unchanged when the first-run choice cannot be saved', async () => {
    const { store, repos } = await testStore();
    await store.getState().load();
    vi.spyOn(repos.settings, 'save').mockRejectedValueOnce(new Error('quota'));
    await expect(store.getState().finishFirstRun('daysSeasons')).rejects.toThrow('quota');
    expect(store.getState().settings.firstRunDone).toBe(false);
  });
});

describe('app store: writing and filing cards', () => {
  it('makes a new unsaved draft, a white One-time card by default', async () => {
    const { store } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const draft = store.getState().newDraft();
    expect(draft).toMatchObject({ categoryId: 'oneTime', status: 'draft', title: '' });
    expect(store.getState().newDraft('daily').categoryId).toBe('daily');
    expect(store.getState().cards).toEqual([]);
  });

  it('saves a draft and keeps it in the store, updating it in place', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const draft = store.getState().newDraft();
    await store.getState().saveDraft({ ...draft, title: 'Call' });
    await store.getState().saveDraft({ ...draft, title: 'Call mom' });
    expect(store.getState().cards.map((c) => c.title)).toEqual(['Call mom']);
    expect((await repos.cards.get(draft.id))?.title).toBe('Call mom');
  });

  it('files a finished card and saves it as active', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const draft = { ...store.getState().newDraft('daily'), title: 'Make bed' };
    const result = await store.getState().fileDraft(draft);
    expect(result).toMatchObject({ ok: true, card: { status: 'active', filedOn: '2026-12-03' } });
    expect((await repos.cards.get(draft.id))?.status).toBe('active');
    expect(store.getState().cards).toHaveLength(1);
  });

  it('does not save a card that is missing something', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const result = await store.getState().fileDraft(store.getState().newDraft());
    expect(result).toMatchObject({ ok: false });
    expect(await repos.cards.list()).toEqual([]);
  });

  it('treats a card of an unknown category as one-time', async () => {
    const { store } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const result = await store
      .getState()
      .fileDraft({ ...store.getState().newDraft('gone'), title: 'x' });
    expect(result).toMatchObject({ ok: false, problems: [{ code: 'tabOrDateRequired' }] });
  });

  it('files a card dropped on a tab, with the day tab’s date', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const draft = { ...store.getState().newDraft(), title: 'Call mom' };
    const result = await store.getState().fileDraftIn(draft, 'mon');
    expect(result).toMatchObject({ ok: true, card: { dueDate: '2026-12-07', tabId: null } });
    expect((await repos.cards.get(draft.id))?.dueDate).toBe('2026-12-07');
  });

  it('saves edits to a filed card, keeping or changing its place', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const draft = { ...store.getState().newDraft(), title: 'Call mom' };
    const filed = await store.getState().fileDraftIn(draft, 'nextWeek');
    if (!filed.ok) throw new Error('not filed');
    await store.getState().saveEdits({ ...filed.card, title: 'Call dad' });
    expect(await repos.cards.get(draft.id)).toMatchObject({ title: 'Call dad', tabId: 'nextWeek' });
    const moved = await store
      .getState()
      .saveEdits({ ...filed.card, tabId: null, dueDate: localDate('2026-12-05') });
    expect(moved).toMatchObject({ ok: true, card: { dueDate: '2026-12-05', tabId: null } });
    expect(store.getState().cards).toHaveLength(1);
  });

  it('deletes a card with its records, and Undo puts both back', async () => {
    const { store, repos, ctx } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const filed = await store
      .getState()
      .fileDraft({ ...store.getState().newDraft('daily'), title: 'Make bed' });
    if (!filed.ok) throw new Error('not filed');
    await repos.completions.save(
      createCompletion(
        {
          cardId: filed.card.id,
          date: localDate('2026-12-03'),
          outcome: 'completed',
          routineId: null,
        },
        ctx,
      ),
    );
    const deleted = await store.getState().deleteCard(filed.card.id);
    expect(deleted?.records).toHaveLength(1);
    expect(store.getState().cards).toEqual([]);
    expect(await repos.cards.list()).toEqual([]);
    expect(await repos.completions.forCard(filed.card.id)).toEqual([]);

    if (!deleted) throw new Error('nothing deleted');
    await store.getState().restoreCard(deleted);
    expect(store.getState().cards.map((c) => c.title)).toEqual(['Make bed']);
    expect(await repos.completions.forCard(filed.card.id)).toHaveLength(1);
    expect(await store.getState().deleteCard('nope')).toBeNull();
  });

  it('deletes a card that is saved but not yet in the store', async () => {
    const { store, repos, ctx } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const card = createCard({ categoryId: 'oneTime', title: 'Racing' }, ctx);
    await repos.cards.save(card);
    expect(await store.getState().deleteCard(card.id)).toMatchObject({ card: { title: 'Racing' } });
    expect(await repos.cards.list()).toEqual([]);
  });

  it('discards a draft the same way', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    const draft = { ...store.getState().newDraft(), title: 'Half wri' };
    await store.getState().saveDraft(draft);
    const deleted = await store.getState().deleteCard(draft.id);
    expect(deleted).toEqual({ card: draft, records: [] });
    expect(await repos.cards.list()).toEqual([]);
    if (!deleted) throw new Error('nothing deleted');
    await store.getState().restoreCard(deleted);
    expect((await repos.cards.get(draft.id))?.status).toBe('draft');
  });
});
