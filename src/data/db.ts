/** The Dexie database (D-066). Open it with `openDatabase` (`seed.ts`), which also seeds it. */
import Dexie, { type DexieOptions, type Table } from 'dexie';
import type { TodayTable } from '@domain/advance';
import type {
  Card,
  Category,
  CompletionRecord,
  LocalDate,
  Routine,
  Settings,
  Zone,
  Timestamp,
} from '@domain/model';
import { MIGRATIONS, upgradeFor, type Migration, type TableName } from './schema';

export const DEFAULT_DB_NAME = 'digital-tickler';

/** The one key of the settings table. */
export const SETTINGS_KEY = 'app';

/** The cards moved during the weekly review of `reviewDate` (part 9.2). */
export interface ReviewMoves {
  reviewDate: LocalDate;
  cardIds: string[];
}

/** Keys and values of the meta table. */
export interface Meta {
  /** The last day the app was opened; the rollover runs from here (2.4 notes). */
  lastOpened: LocalDate;
  /**
   * Today's table: the completed pile and the gaps (part 3.4). Not in backups; a new day
   * starts a clean table anyway.
   */
  todayTable: TodayTable;
  /**
   * The day catch-up was last finished (part 3.5, D-084): earlier days aren't offered
   * again. Not in backups; without it, the whole last week is offered.
   */
  catchUpFrom: LocalDate;
  /**
   * The review day of the last weekly review finished (part 9.1, D-167); that review isn't
   * offered again. Not in backups.
   */
  reviewDoneOn: LocalDate;
  /** The day "Not now" hid the review banner (part 9.1). Not in backups. */
  reviewSnoozedOn: LocalDate;
  /**
   * The cards moved during the current weekly review (part 9.2, D-169): they get no skip at
   * Finish, wherever they went. Not in backups.
   */
  reviewMoves: ReviewMoves;
  /** When the data was last exported (part 7.3c). Not in backups, and kept by an import. */
  lastExported: Timestamp;
}
export type MetaKey = keyof Meta;

export class TicklerDb extends Dexie {
  declare settings: Table<Settings, typeof SETTINGS_KEY>;
  declare categories: Table<Category, string>;
  declare cards: Table<Card, string>;
  declare completions: Table<CompletionRecord, string>;
  declare routines: Table<Routine, string>;
  declare zones: Table<Zone, string>;
  declare meta: Table<Meta[MetaKey], MetaKey>;

  constructor(
    name: string = DEFAULT_DB_NAME,
    migrations: readonly Migration[] = MIGRATIONS,
    options?: DexieOptions,
  ) {
    super(name, options);
    for (const m of migrations) {
      const version = this.version(m.version).stores(m.stores);
      const tables = new Set(Object.keys(m.upgrade ?? {}) as TableName[]);
      tables.add('settings'); // keeps `settings.schemaVersion` in step
      version.upgrade(async (tx) => {
        for (const table of tables) {
          const step = upgradeFor(table, m.version - 1, [m]);
          await tx
            .table(table)
            .toCollection()
            .modify((record: Record<string, unknown>, ref: { value: unknown }) => {
              ref.value = step(record);
            });
        }
      });
    }
  }
}
