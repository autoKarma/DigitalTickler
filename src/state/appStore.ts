/**
 * The app store (Zustand, D-068): the loaded settings, categories and cards, and the
 * actions that change them. Every write goes through the repositories first; the store
 * only changes once the write has succeeded.
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Clock } from '@domain/clock';
import {
  defaultSettings,
  toLocalDate,
  type Card,
  type Category,
  type LocalDate,
  type ModeId,
  type Settings,
} from '@domain/model';
import type { Repositories } from '@data/repositories';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface AppState {
  status: LoadStatus;
  /** Why loading failed, for the error screen. */
  error: string | null;
  settings: Settings;
  categories: Category[];
  cards: Card[];
  /** The local calendar day the app is showing. */
  today: LocalDate;
  /** Opens the database and loads everything. Safe to call more than once. */
  load: () => Promise<void>;
  /** Saves the first-run mode choice (WL 4). */
  finishFirstRun: (mode: ModeId) => Promise<void>;
}

export type AppStore = StoreApi<AppState>;

export interface AppStoreDeps {
  /** Opens the database; called once, by the first `load()`. */
  connect: () => Promise<Repositories>;
  clock: Clock;
}

export function createAppStore({ connect, clock }: AppStoreDeps): AppStore {
  let repos: Promise<Repositories> | null = null;
  const repositories = () => (repos ??= connect());

  return createStore<AppState>()((set, get) => ({
    status: 'idle',
    error: null,
    settings: defaultSettings(),
    categories: [],
    cards: [],
    today: toLocalDate(clock.now()),

    async load() {
      if (get().status === 'loading' || get().status === 'ready') return;
      set({ status: 'loading', error: null });
      try {
        const r = await repositories();
        const [settings, categories, cards] = await Promise.all([
          r.settings.get(),
          r.categories.list(),
          r.cards.list(),
        ]);
        set({
          status: 'ready',
          settings,
          categories,
          cards,
          today: toLocalDate(clock.now()),
        });
      } catch (error) {
        repos = null;
        set({ status: 'error', error: error instanceof Error ? error.message : String(error) });
      }
    },

    async finishFirstRun(mode) {
      const settings: Settings = { ...get().settings, mode, firstRunDone: true };
      await (await repositories()).settings.save(settings);
      set({ settings });
    },
  }));
}
