/** Opening and first-run seeding of the database. */
import type { DexieOptions } from 'dexie';
import { defaultCategories, defaultSettings, type ModelContext } from '@domain/model';
import { DEFAULT_DB_NAME, SETTINGS_KEY, TicklerDb } from './db';
import { MIGRATIONS, type Migration } from './schema';

/**
 * Adds the default settings and any missing built-in categories. Safe to run on every
 * open: it never overwrites what is there, and restores a built-in category if one is
 * somehow missing.
 */
export async function seed(db: TicklerDb, ctx: ModelContext): Promise<void> {
  await db.transaction('rw', db.settings, db.categories, async () => {
    if ((await db.settings.get(SETTINGS_KEY)) === undefined) {
      await db.settings.put(defaultSettings(), SETTINGS_KEY);
    }
    const builtIns = defaultCategories(ctx);
    const existing = await db.categories.bulkGet(builtIns.map((c) => c.id));
    const missing = builtIns.filter((_, i) => existing[i] === undefined);
    if (missing.length > 0) await db.categories.bulkAdd(missing);
  });
}

export interface OpenOptions {
  name?: string;
  migrations?: readonly Migration[];
  /** Dexie options; tests pass fake-indexeddb here. */
  dexie?: DexieOptions;
}

/** Opens (and if needed creates or migrates) the database, then seeds it. */
export async function openDatabase(ctx: ModelContext, options: OpenOptions = {}) {
  const db = new TicklerDb(
    options.name ?? DEFAULT_DB_NAME,
    options.migrations ?? MIGRATIONS,
    options.dexie,
  );
  await db.open();
  await seed(db, ctx);
  return db;
}
