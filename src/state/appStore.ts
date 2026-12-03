/**
 * The app store (Zustand, D-068): the loaded settings, categories and cards, and the
 * actions that change them. Every write goes through the repositories first; the store
 * only changes once the write has succeeded.
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Clock } from '@domain/clock';
import {
  completeCard,
  condenseTable,
  emptyTable,
  fileNewCard,
  fileNewCardIn,
  moveFromToday,
  saveCardEdits,
  skipCard,
  tableAfterComplete,
  tableAfterUndo,
  tableFor,
  type ActionResult,
  type FileNewResult,
  type FileTarget,
  type TodayTable,
} from '@domain/advance';
import {
  createCard,
  defaultSettings,
  kindOf,
  toLocalDate,
  type Card,
  type CardKind,
  type CategoryId,
  type IdGenerator,
  type Category,
  type CompletionRecord,
  type LocalDate,
  type ModeId,
  type Settings,
  type TabId,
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
  /** Completion records dated today (a daily card with one is finished for the day). */
  todayRecords: CompletionRecord[];
  /** The Today table: the completed pile and the gaps left behind (WL 8.5). */
  table: TodayTable;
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
  /** Drops a card being written on a tab: files it there at once (D-078). */
  fileDraftIn: (card: Card, tabId: TabId) => Promise<FileNewResult>;
  /** Saves changes to a finished card (the pencil); re-files it if its place changed. */
  saveEdits: (card: Card) => Promise<FileNewResult>;
  /** Deletes a card (or discards a draft); returns what is needed to undo it. */
  deleteCard: (id: string) => Promise<DeletedCard | null>;
  /** Puts a deleted card back, with its completion records (Undo). */
  restoreCard: (deleted: DeletedCard) => Promise<void>;
  /** Completes a card on the Today table (left half, WL 8.4). */
  completeOnTable: (id: string) => Promise<TableOutcome | null>;
  /** Skips a daily or recurring card on the Today table (right half, WL 8.7). */
  skipOnTable: (id: string) => Promise<TableOutcome | null>;
  /**
   * Moves a card off the Today table to a later folder or date: a skip for today, by type
   * (D-081, D-083; `moveFromToday`).
   */
  moveOnTable: (id: string, target: FileTarget) => Promise<TableOutcome | null>;
  /** Undoes a complete, skip or reschedule from the Today table. */
  undoOnTable: (outcome: TableOutcome) => Promise<void>;
  /** Closes the gaps left by completed cards (WL 8.5). */
  condense: () => Promise<void>;
  /** Changes some settings and saves them. */
  updateSettings: (changes: Partial<Settings>) => Promise<void>;
  /** The message shown at the bottom of the screen; it outlives the screen that set it. */
  toast: ToastMessage | null;
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  /** Closes the toast; with an id, only if that toast is still the one showing. */
  dismissToast: (id?: number) => void;
}

export interface ToastMessage {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** What a tap on the Today table did, with what is needed to undo it. */
export interface TableOutcome {
  before: Card;
  after: Card;
  records: CompletionRecord[];
  completed: boolean;
}

export interface DeletedCard {
  card: Card;
  records: CompletionRecord[];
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
  let toastSeq = 0;
  const repositories = () => (repos ??= connect());

  return createStore<AppState>()((set, get) => {
    /** Runs a filing rule for the card's type and saves the result when it succeeds. */
    async function store(
      rule: (kind: CardKind, today: LocalDate, settings: Settings) => FileNewResult,
      card: Card,
    ): Promise<FileNewResult> {
      const { categories, settings } = get();
      const kind = kindOf(card.categoryId, categories) ?? 'oneTime';
      const today = toLocalDate(clock.now());
      const result = rule(kind, today, settings);
      if (!result.ok) return result;
      await (await repositories()).cards.save(result.card);
      set({ cards: upsert(get().cards, result.card), today });
      return result;
    }

    /** Runs a Today-table action on a card and saves the card, its records and the table. */
    async function act(
      id: string,
      completed: boolean,
      action: (card: Card, kind: CardKind, today: LocalDate) => ActionResult,
    ): Promise<TableOutcome | null> {
      const { cards, categories, settings } = get();
      const before = cards.find((c) => c.id === id);
      const kind = before && kindOf(before.categoryId, categories);
      if (!before || kind === undefined) return null;
      const today = get().today;
      const { card: after, records } = action(before, kind, today);
      const r = await repositories();
      await r.cards.save(after);
      await r.completions.saveMany(records);
      const table = completed
        ? tableAfterComplete(get().table, id, !settings.autoCondense)
        : get().table;
      if (table !== get().table) await r.meta.setTodayTable(table);
      set({
        cards: upsert(get().cards, after),
        todayRecords: [...get().todayRecords, ...records.filter((rec) => rec.date === today)],
        table,
      });
      return { before, after, records, completed };
    }

    return {
      status: 'idle',
      error: null,
      settings: defaultSettings(),
      categories: [],
      cards: [],
      today: toLocalDate(clock.now()),
      todayRecords: [],
      table: emptyTable(toLocalDate(clock.now())),
      newId,

      toast: null,
      showToast(toast) {
        toastSeq += 1;
        set({ toast: { ...toast, id: toastSeq } });
      },
      dismissToast(id) {
        if (id === undefined || get().toast?.id === id) set({ toast: null });
      },

      async load() {
        if (get().status === 'loading' || get().status === 'ready') return;
        set({ status: 'loading', error: null });
        try {
          const r = await repositories();
          const today = toLocalDate(clock.now());
          const [settings, categories, cards, todayRecords, stored] = await Promise.all([
            r.settings.get(),
            r.categories.list(),
            r.cards.list(),
            r.completions.onDate(today),
            r.meta.todayTable(),
          ]);
          set({
            status: 'ready',
            settings,
            categories,
            cards,
            today,
            todayRecords,
            table: tableFor(stored, today),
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
        return store(
          (kind, today, settings) => fileNewCard(card, kind, today, settings, { clock }),
          card,
        );
      },

      async fileDraftIn(card, tabId) {
        return store(
          (kind, today, settings) => fileNewCardIn(card, kind, tabId, today, settings, { clock }),
          card,
        );
      },

      async saveEdits(card) {
        const before = get().cards.find((c) => c.id === card.id) ?? card;
        return store(
          (kind, today, settings) => saveCardEdits(before, card, kind, today, settings, { clock }),
          card,
        );
      },

      async deleteCard(id) {
        // Read from the database, not the store: a save may have landed there just now.
        const r = await repositories();
        const card = (await r.cards.get(id)) ?? get().cards.find((c) => c.id === id);
        if (!card) return null;
        const records = await r.completions.forCard(id);
        await r.cards.delete(id);
        set({ cards: get().cards.filter((c) => c.id !== id) });
        return { card, records };
      },

      completeOnTable(id) {
        return act(id, true, (card, kind, today) =>
          completeCard(card, kind, today, { clock, newId }),
        );
      },

      skipOnTable(id) {
        return act(id, false, (card, kind, today) => skipCard(card, kind, today, { clock, newId }));
      },

      moveOnTable(id, target) {
        return act(id, false, (card, kind, today) =>
          moveFromToday(card, kind, target, today, get().settings, { clock, newId }),
        );
      },

      async undoOnTable({ before, records, completed }) {
        const r = await repositories();
        await r.cards.save(before);
        await Promise.all(records.map((rec) => r.completions.delete(rec.id)));
        const ids = new Set(records.map((rec) => rec.id));
        const table = completed ? tableAfterUndo(get().table, before.id) : get().table;
        if (table !== get().table) await r.meta.setTodayTable(table);
        set({
          cards: upsert(get().cards, before),
          todayRecords: get().todayRecords.filter((rec) => !ids.has(rec.id)),
          table,
        });
      },

      async condense() {
        const table = condenseTable(get().table);
        await (await repositories()).meta.setTodayTable(table);
        set({ table });
      },

      async updateSettings(changes) {
        const settings: Settings = { ...get().settings, ...changes };
        await (await repositories()).settings.save(settings);
        set({ settings });
      },

      async restoreCard({ card, records }) {
        const r = await repositories();
        await r.cards.save(card);
        if (records.length > 0) await r.completions.saveMany(records);
        set({ cards: upsert(get().cards, card) });
      },
    };
  });
}

function upsert(cards: readonly Card[], card: Card): Card[] {
  const index = cards.findIndex((c) => c.id === card.id);
  return index < 0 ? [...cards, card] : cards.map((c, i) => (i === index ? card : c));
}
