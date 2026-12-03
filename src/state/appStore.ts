/**
 * The app store (Zustand, D-068): the loaded settings, categories and cards, and the
 * actions that change them. Every write goes through the repositories first; the store
 * only changes once the write has succeeded.
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Clock } from '@domain/clock';
import { fileNewCard, type FileNewResult } from '@domain/advance';
import {
  createCard,
  defaultSettings,
  kindOf,
  toLocalDate,
  type Card,
  type CategoryId,
  type IdGenerator,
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
  /** Makes ids for new records (cards, detail lines). */
  newId: IdGenerator;
  /** A new, unsaved draft card (WL 7.3: white One-time by default). */
  newDraft: (categoryId?: CategoryId) => Card;
  /** Saves a card being written, so leaving the editor loses nothing. */
  saveDraft: (card: Card) => Promise<void>;
  /** Presses File on a card being written; saves it when nothing is missing. */
  fileDraft: (card: Card) => Promise<FileNewResult>;
}

export type AppStore = StoreApi<AppState>;

export interface AppStoreDeps {
  /** Opens the database; called once, by the first `load()`. */
  connect: () => Promise<Repositories>;
  clock: Clock;
  newId: IdGenerator;
}

export function createAppStore({ connect, clock, newId }: AppStoreDeps): AppStore {
  let repos: Promise<Repositories> | null = null;
  const repositories = () => (repos ??= connect());

  return createStore<AppState>()((set, get) => ({
    status: 'idle',
    error: null,
    settings: defaultSettings(),
    categories: [],
    cards: [],
    today: toLocalDate(clock.now()),
    newId,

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

    newDraft(categoryId = 'oneTime') {
      return createCard({ categoryId }, { clock, newId });
    },

    async saveDraft(card) {
      await (await repositories()).cards.save(card);
      set({ cards: upsert(get().cards, card) });
    },

    async fileDraft(card) {
      const { categories, settings } = get();
      const kind = kindOf(card.categoryId, categories) ?? 'oneTime';
      const today = toLocalDate(clock.now());
      const result = fileNewCard(card, kind, today, settings, { clock });
      if (!result.ok) return result;
      await (await repositories()).cards.save(result.card);
      set({ cards: upsert(get().cards, result.card), today });
      return result;
    },
  }));
}

function upsert(cards: readonly Card[], card: Card): Card[] {
  const index = cards.findIndex((c) => c.id === card.id);
  return index < 0 ? [...cards, card] : cards.map((c, i) => (i === index ? card : c));
}
