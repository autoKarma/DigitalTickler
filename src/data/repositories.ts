/**
 * Repositories: the only way the app reads and writes stored data (D-066).
 * Every write is validated with the domain validators. Writes that touch more than one
 * table run in one transaction, so links (a card's completions, routine membership,
 * zone task cards) never point at something that isn't there.
 */
import Dexie from 'dexie';
import type { TodayTable } from '@domain/advance';
import {
  defaultSettings,
  type Card,
  type CardStatus,
  type Category,
  type CompletionRecord,
  type LocalDate,
  type Routine,
  type Settings,
  type ModelContext,
  type TabId,
  type Timestamp,
  type Zone,
} from '@domain/model';
import type { Clock } from '@domain/clock';
import { exportBackup, importBackup, type Backup, type ImportResult } from './backup';
import { SETTINGS_KEY, type Meta, type MetaKey, type ReviewMoves, type TicklerDb } from './db';
import { assertValid } from './validate';

export type IntegrityCode = 'unknownCategory' | 'unknownCard' | 'categoryInUse' | 'builtInCategory';

/** Thrown when a write would break a link between records. */
export class IntegrityError extends Error {
  constructor(
    readonly code: IntegrityCode,
    readonly id: string,
  ) {
    super(`${code}: ${id}`);
    this.name = 'IntegrityError';
  }
}

export interface Repositories {
  settings: ReturnType<typeof settingsRepo>;
  categories: ReturnType<typeof categoriesRepo>;
  cards: ReturnType<typeof cardsRepo>;
  completions: ReturnType<typeof completionsRepo>;
  routines: ReturnType<typeof routinesRepo>;
  zones: ReturnType<typeof zonesRepo>;
  packs: ReturnType<typeof packsRepo>;
  meta: ReturnType<typeof metaRepo>;
  backup: ReturnType<typeof backupRepo>;
}

export function createRepositories(db: TicklerDb): Repositories {
  return {
    settings: settingsRepo(db),
    categories: categoriesRepo(db),
    cards: cardsRepo(db),
    completions: completionsRepo(db),
    routines: routinesRepo(db),
    zones: zonesRepo(db),
    packs: packsRepo(db),
    meta: metaRepo(db),
    backup: backupRepo(db),
  };
}

function settingsRepo(db: TicklerDb) {
  return {
    /** The stored settings, or the defaults before the first save. */
    async get(): Promise<Settings> {
      return (await db.settings.get(SETTINGS_KEY)) ?? defaultSettings();
    },
    async save(settings: Settings): Promise<void> {
      assertValid('settings', settings);
      await db.settings.put(settings, SETTINGS_KEY);
    },
  };
}

function categoriesRepo(db: TicklerDb) {
  return {
    get: (id: string) => db.categories.get(id),
    /** In picker order. */
    list: () => db.categories.orderBy('order').toArray(),
    async save(category: Category): Promise<void> {
      assertValid('categories', category);
      await db.categories.put(category);
    },
    /** Only custom categories with no cards can be deleted. */
    async delete(id: string): Promise<void> {
      await db.transaction('rw', db.categories, db.cards, async () => {
        const category = await db.categories.get(id);
        if (!category) return;
        if (category.builtIn) throw new IntegrityError('builtInCategory', id);
        if ((await db.cards.where('categoryId').equals(id).count()) > 0) {
          throw new IntegrityError('categoryInUse', id);
        }
        await db.categories.delete(id);
      });
    },
    /**
     * Deletes a custom category, first moving its cards to `toId` (D-154), all or nothing.
     * Returns the moved cards as they were, for Undo (`restore`).
     */
    async deleteMovingCards(id: string, toId: string, updatedAt: Timestamp): Promise<Card[]> {
      return db.transaction('rw', db.categories, db.cards, async () => {
        const category = await db.categories.get(id);
        if (!category) return [];
        if (category.builtIn) throw new IntegrityError('builtInCategory', id);
        if (toId === id || !(await db.categories.get(toId))) {
          throw new IntegrityError('unknownCategory', toId);
        }
        const cards = await db.cards.where('categoryId').equals(id).toArray();
        const moved = cards.map((card) => ({ ...card, categoryId: toId, updatedAt }));
        moved.forEach((card) => {
          assertValid('cards', card);
        });
        await db.cards.bulkPut(moved);
        await db.categories.delete(id);
        return cards;
      });
    },
    /** Puts a deleted category and its cards back (Undo of `deleteMovingCards`). */
    async restore(category: Category, cards: readonly Card[]): Promise<void> {
      assertValid('categories', category);
      cards.forEach((card) => {
        assertValid('cards', card);
      });
      await db.transaction('rw', db.categories, db.cards, async () => {
        await db.categories.put(category);
        await db.cards.bulkPut([...cards]);
      });
    },
  };
}

function cardsRepo(db: TicklerDb) {
  async function checkCategory(card: Card): Promise<void> {
    if (!(await db.categories.get(card.categoryId))) {
      throw new IntegrityError('unknownCategory', card.categoryId);
    }
  }
  return {
    get: (id: string) => db.cards.get(id),
    list: () => db.cards.toArray(),
    withStatus: (status: CardStatus) => db.cards.where('status').equals(status).toArray(),
    inTab: (tabId: TabId) => db.cards.where('tabId').equals(tabId).toArray(),
    dueOn: (date: LocalDate) => db.cards.where('dueDate').equals(date).toArray(),
    inProject: (projectId: string) => db.cards.where('projectId').equals(projectId).toArray(),
    async save(card: Card): Promise<void> {
      assertValid('cards', card);
      await db.transaction('rw', db.cards, db.categories, async () => {
        await checkCategory(card);
        await db.cards.put(card);
      });
    },
    /** Saves several cards at once, e.g. the result of a rollover. All or nothing. */
    async saveMany(cards: readonly Card[]): Promise<void> {
      for (const card of cards) assertValid('cards', card);
      await db.transaction('rw', db.cards, db.categories, async () => {
        for (const card of cards) await checkCategory(card);
        await db.cards.bulkPut([...cards]);
      });
    },
    /** Deletes the card with its completions, and unlinks it from routines and zone tasks. */
    async delete(id: string): Promise<void> {
      await db.transaction('rw', [db.cards, db.completions, db.routines, db.zones], () =>
        deleteCard(id),
      );
    },
    /**
     * Saves some cards and deletes others (with their completions and links) in one go, e.g.
     * a project with its subtask cards (D-117). All or nothing.
     */
    async change(save: readonly Card[], remove: readonly string[]): Promise<void> {
      for (const card of save) assertValid('cards', card);
      await db.transaction(
        'rw',
        [db.cards, db.categories, db.completions, db.routines, db.zones],
        async () => {
          for (const card of save) await checkCategory(card);
          await db.cards.bulkPut([...save]);
          for (const id of remove) await deleteCard(id);
        },
      );
    },
  };

  async function deleteCard(id: string): Promise<void> {
    await db.completions.where('cardId').equals(id).delete();
    await db.routines
      .filter((r) => r.cardIds.includes(id))
      .modify((r) => {
        r.cardIds = r.cardIds.filter((c) => c !== id);
      });
    await db.zones
      .filter((z) => z.tasks.some((t) => t.cardId === id))
      .modify((z) => {
        z.tasks = z.tasks.map((t) => (t.cardId === id ? { ...t, cardId: null } : t));
      });
    await db.cards.delete(id);
  }
}

function completionsRepo(db: TicklerDb) {
  async function checkCards(records: readonly CompletionRecord[]): Promise<void> {
    const ids = [...new Set(records.map((r) => r.cardId))];
    const found = await db.cards.bulkGet(ids);
    const missing = ids.find((_, i) => found[i] === undefined);
    if (missing !== undefined) throw new IntegrityError('unknownCard', missing);
  }
  return {
    get: (id: string) => db.completions.get(id),
    /** A card's records, oldest first, optionally limited to `from`..`to` (inclusive). */
    forCard(cardId: string, from?: LocalDate, to?: LocalDate): Promise<CompletionRecord[]> {
      return db.completions
        .where('[cardId+date]')
        .between([cardId, from ?? Dexie.minKey], [cardId, to ?? Dexie.maxKey], true, true)
        .toArray();
    },
    /** A card's records for one day. */
    forCardOn: (cardId: string, date: LocalDate) =>
      db.completions.where('[cardId+date]').equals([cardId, date]).toArray(),
    onDate: (date: LocalDate) => db.completions.where('date').equals(date).toArray(),
    /** All records dated `from`..`to` (inclusive). */
    between: (from: LocalDate, to: LocalDate) =>
      db.completions.where('date').between(from, to, true, true).toArray(),
    async save(record: CompletionRecord): Promise<void> {
      await this.saveMany([record]);
    },
    async saveMany(records: readonly CompletionRecord[]): Promise<void> {
      for (const record of records) assertValid('completions', record);
      await db.transaction('rw', db.completions, db.cards, async () => {
        await checkCards(records);
        await db.completions.bulkPut([...records]);
      });
    },
    delete: (id: string) => db.completions.delete(id),
  };
}

function routinesRepo(db: TicklerDb) {
  /** Saves the routine and sets `routineId` on exactly its cards (inside a transaction). */
  async function put(routine: Routine): Promise<void> {
    const members = await db.cards.bulkGet(routine.cardIds);
    const missing = routine.cardIds.find((_, i) => members[i] === undefined);
    if (missing !== undefined) throw new IntegrityError('unknownCard', missing);
    await unlinkCards(db, routine.id, routine.cardIds);
    await db.cards.where('id').anyOf(routine.cardIds).modify({ routineId: routine.id });
    await db.routines.put(routine);
  }
  async function remove(id: string): Promise<void> {
    await unlinkCards(db, id, []);
    await db.routines.delete(id);
  }
  return {
    get: (id: string) => db.routines.get(id),
    list: () => db.routines.toArray(),
    /** Saves the routine and sets `routineId` on exactly its cards. */
    async save(routine: Routine): Promise<void> {
      assertValid('routines', routine);
      await db.transaction('rw', db.routines, db.cards, () => put(routine));
    },
    async delete(id: string): Promise<void> {
      await db.transaction('rw', db.routines, db.cards, () => remove(id));
    },
    /**
     * Saves a card and the routines it joined or left, all or nothing (part 5.1): routines
     * in `remove` are deleted, those in `save` saved.
     */
    async saveCardIn(
      card: Card,
      { save, remove: removed }: { save: readonly Routine[]; remove: readonly Routine[] },
    ): Promise<void> {
      assertValid('cards', card);
      for (const routine of save) assertValid('routines', routine);
      await db.transaction('rw', [db.routines, db.cards, db.categories], async () => {
        if (!(await db.categories.get(card.categoryId))) {
          throw new IntegrityError('unknownCategory', card.categoryId);
        }
        await db.cards.put(card);
        for (const routine of removed) await remove(routine.id);
        for (const routine of save) await put(routine);
      });
    },
  };
}

/** Clears `routineId` on the routine's cards that aren't in `keep`. */
async function unlinkCards(db: TicklerDb, routineId: string, keep: readonly string[]) {
  await db.cards
    .where('routineId')
    .equals(routineId)
    .filter((c) => !keep.includes(c.id))
    .modify({ routineId: null });
}

function zonesRepo(db: TicklerDb) {
  return {
    get: (id: string) => db.zones.get(id),
    list: () => db.zones.toArray(),
    async save(zone: Zone): Promise<void> {
      assertValid('zones', zone);
      await db.zones.put(zone);
    },
    delete: (id: string) => db.zones.delete(id),
    /**
     * Saves the zone with cards it changed (a task's card renamed or let go, part 8.2), in
     * one transaction. All or nothing.
     */
    async saveWithCards(zone: Zone, cards: readonly Card[]): Promise<void> {
      assertValid('zones', zone);
      for (const card of cards) assertValid('cards', card);
      await db.transaction('rw', db.zones, db.cards, async () => {
        await db.zones.put(zone);
        await db.cards.bulkPut([...cards]);
      });
    },
    /** Deletes the zone and saves its cards, let go of it, in one transaction. */
    async deleteWithCards(id: string, cards: readonly Card[]): Promise<void> {
      for (const card of cards) assertValid('cards', card);
      await db.transaction('rw', db.zones, db.cards, async () => {
        await db.cards.bulkPut([...cards]);
        await db.zones.delete(id);
      });
    },
  };
}

/** What a starter pack adds (part 11.5, D-187). */
export interface PackRecords {
  cards: readonly Card[];
  routines: readonly Routine[];
  zones: readonly Zone[];
}

/** Starter packs: everything a pack adds is saved, or taken away again, all or nothing. */
function packsRepo(db: TicklerDb) {
  return {
    async add({ cards, routines, zones }: PackRecords): Promise<void> {
      for (const card of cards) assertValid('cards', card);
      for (const routine of routines) assertValid('routines', routine);
      for (const zone of zones) assertValid('zones', zone);
      await db.transaction('rw', [db.cards, db.routines, db.zones, db.categories], async () => {
        for (const id of new Set(cards.map((c) => c.categoryId))) {
          if (!(await db.categories.get(id))) throw new IntegrityError('unknownCategory', id);
        }
        await db.cards.bulkAdd([...cards]);
        for (const routine of routines) {
          const members = await db.cards.bulkGet(routine.cardIds);
          const missing = routine.cardIds.find((_, i) => members[i] === undefined);
          if (missing !== undefined) throw new IntegrityError('unknownCard', missing);
        }
        await db.routines.bulkAdd([...routines]);
        await db.zones.bulkAdd([...zones]);
      });
    },
    /** Undo: deletes what a pack added (its routines first, then their cards). */
    async remove({ cards, routines, zones }: PackRecords): Promise<void> {
      await db.transaction('rw', [db.cards, db.routines, db.zones, db.completions], async () => {
        await db.routines.bulkDelete(routines.map((r) => r.id));
        await db.zones.bulkDelete(zones.map((z) => z.id));
        const ids = cards.map((c) => c.id);
        await db.completions.where('cardId').anyOf(ids).delete();
        await db.cards.bulkDelete(ids);
      });
    },
  };
}

function metaRepo(db: TicklerDb) {
  return {
    /** The last day the app was opened, or null on the very first open. */
    async lastOpened(): Promise<LocalDate | null> {
      return ((await db.meta.get('lastOpened')) as LocalDate | undefined) ?? null;
    },
    async setLastOpened(date: LocalDate): Promise<void> {
      await db.meta.put(date, 'lastOpened');
    },
    /** What happened on the Today table (pile and gaps), or null if nothing is stored. */
    async todayTable(): Promise<TodayTable | null> {
      return ((await db.meta.get('todayTable')) as TodayTable | undefined) ?? null;
    },
    async setTodayTable(table: TodayTable): Promise<void> {
      await db.meta.put(table, 'todayTable');
    },
    /**
     * Things moved between the Today table's areas (D-182): the cards and routines that
     * remember their new spot, and today's table, all or nothing.
     */
    async arrangeToday(cards: readonly Card[], routines: readonly Routine[], table: TodayTable) {
      for (const card of cards) assertValid('cards', card);
      for (const routine of routines) assertValid('routines', routine);
      await db.transaction('rw', [db.cards, db.routines, db.meta], async () => {
        const ids = [...cards.map((c) => c.id), ...routines.map((r) => r.id)];
        const found = [
          ...(await db.cards.bulkGet(cards.map((c) => c.id))),
          ...(await db.routines.bulkGet(routines.map((r) => r.id))),
        ];
        const missing = ids.find((_, i) => found[i] === undefined);
        if (missing !== undefined) throw new IntegrityError('unknownCard', missing);
        await db.cards.bulkPut([...cards]);
        await db.routines.bulkPut([...routines]);
        await db.meta.put(table, 'todayTable');
      });
    },
    /** The day catch-up was last finished, or null if it never was (D-084). */
    async catchUpFrom(): Promise<LocalDate | null> {
      return ((await db.meta.get('catchUpFrom')) as LocalDate | undefined) ?? null;
    },
    async setCatchUpFrom(date: LocalDate): Promise<void> {
      await db.meta.put(date, 'catchUpFrom');
    },
    /** The review day of the last weekly review finished, or null (part 9.1, D-167). */
    async reviewDoneOn(): Promise<LocalDate | null> {
      return ((await db.meta.get('reviewDoneOn')) as LocalDate | undefined) ?? null;
    },
    async setReviewDoneOn(date: LocalDate): Promise<void> {
      await db.meta.put(date, 'reviewDoneOn');
    },
    /** The day "Not now" hid the review banner, or null (part 9.1). */
    async reviewSnoozedOn(): Promise<LocalDate | null> {
      return ((await db.meta.get('reviewSnoozedOn')) as LocalDate | undefined) ?? null;
    },
    async setReviewSnoozedOn(date: LocalDate | null): Promise<void> {
      if (date === null) await db.meta.delete('reviewSnoozedOn');
      else await db.meta.put(date, 'reviewSnoozedOn');
    },
    /** The cards moved during the current weekly review, or null (part 9.2, D-169). */
    async reviewMoves(): Promise<ReviewMoves | null> {
      return ((await db.meta.get('reviewMoves')) as ReviewMoves | undefined) ?? null;
    },
    async setReviewMoves(moves: ReviewMoves | null): Promise<void> {
      if (moves === null) await db.meta.delete('reviewMoves');
      else await db.meta.put(moves, 'reviewMoves');
    },
    /** When the data was last exported (part 7.3c), or null if it never was. */
    async lastExported(): Promise<Timestamp | null> {
      return ((await db.meta.get('lastExported')) as Timestamp | undefined) ?? null;
    },
    async setLastExported(at: Timestamp): Promise<void> {
      await db.meta.put(at, 'lastExported');
    },
  };
}

/** Everything stored, with the app's own bookkeeping (Today table, catch-up), for Undo. */
export interface BackupSnapshot {
  backup: Backup;
  meta: [MetaKey, Meta[MetaKey]][];
}

/** Full backups (D-067; part 7.3c). Import replaces everything, all or nothing. */
function backupRepo(db: TicklerDb) {
  /**
   * An import keeps when the data was last exported, and the later of the two finished
   * weekly reviews, so an older backup doesn't offer a review that was done (D-185).
   */
  async function keepingOwnDates<T>(write: () => Promise<T>): Promise<T> {
    const lastExported = await db.meta.get('lastExported');
    const reviewDoneOn = (await db.meta.get('reviewDoneOn')) as LocalDate | undefined;
    const result = await write();
    if (lastExported !== undefined) await db.meta.put(lastExported, 'lastExported');
    const imported = (await db.meta.get('reviewDoneOn')) as LocalDate | undefined;
    if (reviewDoneOn !== undefined && (imported === undefined || imported < reviewDoneOn)) {
      await db.meta.put(reviewDoneOn, 'reviewDoneOn');
    }
    return result;
  }
  return {
    export: (clock: Clock) => exportBackup(db, clock),
    /** Replaces all data with the backup's; see `keepingOwnDates` for what stays. */
    replace: (input: unknown, ctx: ModelContext): Promise<ImportResult> =>
      keepingOwnDates(() => importBackup(db, input, ctx)),
    async snapshot(clock: Clock): Promise<BackupSnapshot> {
      const backup = await exportBackup(db, clock);
      const keys = await db.meta.toCollection().primaryKeys();
      const values = await db.meta.bulkGet(keys);
      const meta = keys.flatMap((key, i): [MetaKey, Meta[MetaKey]][] => {
        const value = values[i];
        return value === undefined ? [] : [[key, value]];
      });
      return { backup, meta };
    },
    /** Puts a snapshot back exactly as it was. */
    async restore(snapshot: BackupSnapshot, ctx: ModelContext): Promise<void> {
      const result = await importBackup(db, snapshot.backup, ctx);
      if (!result.ok) throw new Error(`Could not restore the snapshot: ${result.error.code}`);
      await db.transaction('rw', db.meta, async () => {
        await db.meta.clear();
        for (const [key, value] of snapshot.meta) await db.meta.put(value, key);
      });
    },
  };
}
