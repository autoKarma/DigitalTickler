import { systemClock } from '@domain/clock';
import { randomIds } from '@domain/model';
import { browserStorage, createRepositories, openDatabase } from '@data/index';
import { createAppStore, type AppStore } from '@state/appStore';

/** The real app store: the browser's IndexedDB and the system clock. */
export function createDefaultStore(): AppStore {
  const ctx = { clock: systemClock, newId: randomIds() };
  return createAppStore({
    clock: systemClock,
    newId: ctx.newId,
    connect: async () => createRepositories(await openDatabase(ctx)),
    storage: browserStorage(),
  });
}
