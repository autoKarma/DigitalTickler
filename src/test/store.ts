/** Helpers for state and component tests: an app store on a fresh in-memory database. */
import { fixedClock } from '@domain/clock';
import { sequentialIds, type Settings } from '@domain/model';
import { createRepositories, type Repositories } from '@data/repositories';
import type { StorageLike } from '@data/storage';
import { createAppStore } from '@state/appStore';
import { freshDb, testCtx } from './db';

export async function testRepos(): Promise<Repositories> {
  return createRepositories(await freshDb());
}

/**
 * A store on a fresh database; `settings` are saved first (e.g. `{ firstRunDone: true }`).
 * `storage` stands in for the browser's storage manager (D-177); none by default.
 */
export async function testStore(
  settings: Partial<Settings> = {},
  now = '2026-12-03T12:00:00',
  storage?: StorageLike,
) {
  const repos = await testRepos();
  await repos.settings.save({ ...(await repos.settings.get()), ...settings });
  const store = createAppStore({
    clock: fixedClock(now),
    newId: sequentialIds('s'),
    connect: () => Promise.resolve(repos),
    storage,
  });
  return { store, repos, ctx: testCtx() };
}
