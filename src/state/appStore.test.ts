import { describe, expect, it, vi } from 'vitest';
import { fixedClock } from '@domain/clock';
import { createCard } from '@domain/model';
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
    const store = createAppStore({ clock: fixedClock('2026-12-03T12:00:00'), connect });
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
    const store = createAppStore({ clock: fixedClock('2026-12-03T12:00:00'), connect });
    await store.getState().load();
    expect(store.getState()).toMatchObject({ status: 'error', error: 'blocked' });
    await store.getState().load();
    expect(store.getState()).toMatchObject({ status: 'ready', error: null });
  });

  it('describes failures that are not errors', async () => {
    const store = createAppStore({
      clock: fixedClock('2026-12-03T12:00:00'),
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
      connect: () => Promise.reject('no storage'),
    });
    await store.getState().load();
    expect(store.getState().error).toBe('no storage');
  });

  it('saves the first-run choice so it survives a restart', async () => {
    const { store, repos } = await testStore();
    await store.getState().load();
    await store.getState().finishFirstRun('daysSeasons');
    expect(store.getState().settings).toMatchObject({ mode: 'daysSeasons', firstRunDone: true });
    expect(await repos.settings.get()).toMatchObject({ mode: 'daysSeasons', firstRunDone: true });

    const restarted = createAppStore({
      clock: fixedClock('2026-12-04T08:00:00'),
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
