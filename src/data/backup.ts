/**
 * Full JSON backup (export) and restore (import). Import **replaces** all stored data
 * (D-067). It checks the whole file first: the app marker, the schema version, every
 * record and every link between records. Older backups are migrated with the same
 * transforms as the database (D-066). Nothing is written unless all of it is valid, and
 * the write is one transaction, so a failed import leaves the data as it was.
 */
import type { Clock } from '@domain/clock';
import {
  BUILT_IN_CATEGORY_IDS,
  defaultSettings,
  isLocalDate,
  timestamp,
  type Card,
  type Category,
  type CompletionRecord,
  type LocalDate,
  type ModelContext,
  type Problem,
  type Routine,
  type Settings,
  type Timestamp,
  type Zone,
} from '@domain/model';
import { SETTINGS_KEY, type TicklerDb } from './db';
import { MIGRATIONS, latestVersion, upgradeFor, type Migration, type StoredRecord } from './schema';
import { seed } from './seed';
import { recordProblems, type StoredEntity } from './validate';

/** Marks a file as one of our backups. */
export const BACKUP_APP = 'digital-tickler';

export interface BackupData {
  settings: Settings;
  categories: Category[];
  cards: Card[];
  completions: CompletionRecord[];
  routines: Routine[];
  zones: Zone[];
  /**
   * The app's own dates worth keeping: the last day it was opened, and the review day of
   * the last finished weekly review (D-185; missing from older backups).
   */
  meta: { lastOpened: LocalDate | null; reviewDoneOn: LocalDate | null };
}

export interface Backup {
  app: typeof BACKUP_APP;
  schemaVersion: number;
  exportedAt: Timestamp;
  data: BackupData;
}

type ListEntity = Exclude<StoredEntity, 'settings'>;
const LIST_ENTITIES: readonly ListEntity[] = [
  'categories',
  'cards',
  'completions',
  'routines',
  'zones',
];

/** Why an import was refused. The UI turns the code into words. */
export type ImportError =
  | { code: 'invalidJson' }
  | { code: 'notABackup' }
  | { code: 'newerVersion'; version: number }
  | { code: 'unsupportedVersion'; version: unknown }
  | { code: 'invalidRecord'; table: StoredEntity | 'meta'; index: number; problems: Problem[] }
  | { code: 'duplicateId'; table: ListEntity; id: string }
  | { code: 'brokenLink'; table: ListEntity; id: string; field: string };

export type ParseResult =
  | {
      ok: true;
      data: BackupData;
      fromVersion: number;
      /** When the backup was made, if the file says (shown before importing, part 7.3c). */
      exportedAt: Timestamp | null;
    }
  | { ok: false; error: ImportError };

export type ImportResult =
  | { ok: true; fromVersion: number; counts: Record<ListEntity, number> }
  | { ok: false; error: ImportError };

export async function exportBackup(db: TicklerDb, clock: Clock): Promise<Backup> {
  const tables = [db.settings, db.categories, db.cards, db.completions, db.routines, db.zones];
  const data = await db.transaction('r', [...tables, db.meta], async () => ({
    settings: (await db.settings.get(SETTINGS_KEY)) ?? defaultSettings(),
    categories: await db.categories.orderBy('order').toArray(),
    cards: await db.cards.toArray(),
    completions: await db.completions.toArray(),
    routines: await db.routines.toArray(),
    zones: await db.zones.toArray(),
    meta: {
      lastOpened: ((await db.meta.get('lastOpened')) as LocalDate | undefined) ?? null,
      reviewDoneOn: ((await db.meta.get('reviewDoneOn')) as LocalDate | undefined) ?? null,
    },
  }));
  return { app: BACKUP_APP, schemaVersion: db.verno, exportedAt: timestamp(clock), data };
}

export function backupToJson(backup: Backup): string {
  return JSON.stringify(backup, null, 1);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Checks and migrates a backup (a JSON string or an already parsed value). */
export function parseBackup(
  input: unknown,
  migrations: readonly Migration[] = MIGRATIONS,
): ParseResult {
  let raw = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      return { ok: false, error: { code: 'invalidJson' } };
    }
  }
  if (!isObject(raw) || raw.app !== BACKUP_APP || !isObject(raw.data)) {
    return { ok: false, error: { code: 'notABackup' } };
  }
  const version = raw.schemaVersion;
  const current = latestVersion(migrations);
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: { code: 'unsupportedVersion', version } };
  }
  if (version > current) return { ok: false, error: { code: 'newerVersion', version } };

  const src = raw.data;
  const settings = migrateRecord('settings', src.settings, version, migrations);
  if (!settings.ok) {
    return error({
      code: 'invalidRecord',
      table: 'settings',
      index: 0,
      problems: settings.problems,
    });
  }

  const lists: Partial<Record<ListEntity, unknown[]>> = {};
  for (const table of LIST_ENTITIES) {
    const rows = src[table];
    if (!Array.isArray(rows)) {
      return error({
        code: 'invalidRecord',
        table,
        index: -1,
        problems: [{ code: 'notAList', field: table }],
      });
    }
    const upgraded: unknown[] = [];
    const ids = new Set<string>();
    for (const [index, row] of rows.entries()) {
      const result = migrateRecord(table, row, version, migrations);
      if (!result.ok) {
        return error({ code: 'invalidRecord', table, index, problems: result.problems });
      }
      const record = result.record;
      const id = (record as { id: string }).id;
      if (ids.has(id)) return error({ code: 'duplicateId', table, id });
      ids.add(id);
      upgraded.push(record);
    }
    lists[table] = upgraded;
  }

  const meta = isObject(src.meta) ? src.meta : {};
  const lastOpened = meta.lastOpened ?? null;
  const reviewDoneOn = meta.reviewDoneOn ?? null;
  for (const [field, value] of [
    ['lastOpened', lastOpened],
    ['reviewDoneOn', reviewDoneOn],
  ] as const) {
    if (value !== null && !isLocalDate(value)) {
      return error({
        code: 'invalidRecord',
        table: 'meta',
        index: 0,
        problems: [{ code: 'invalidDate', field }],
      });
    }
  }

  const data = {
    ...lists,
    settings: settings.record,
    meta: { lastOpened, reviewDoneOn },
  } as unknown as BackupData;
  const broken = brokenLink(data);
  if (broken) return error(broken);
  const exportedAt = typeof raw.exportedAt === 'string' ? raw.exportedAt : null;
  return { ok: true, data, fromVersion: version, exportedAt };
}

/** Upgrades one record from `version` to the latest, then checks it. */
function migrateRecord(
  entity: StoredEntity,
  value: unknown,
  version: number,
  migrations: readonly Migration[],
): { ok: true; record: StoredRecord } | { ok: false; problems: Problem[] } {
  if (!isObject(value)) return { ok: false, problems: [{ code: 'notAnObject', field: '' }] };
  let record: StoredRecord;
  try {
    record = upgradeFor(entity, version, migrations)(value);
  } catch {
    return { ok: false, problems: [{ code: 'malformed', field: '' }] };
  }
  const problems = recordProblems(entity, record);
  return problems.length > 0 ? { ok: false, problems } : { ok: true, record };
}

function error(e: ImportError): ParseResult {
  return { ok: false, error: e };
}

/** The first link that points at a record the backup doesn't contain. */
function brokenLink(data: BackupData): ImportError | null {
  const categories = new Set<string>([
    ...BUILT_IN_CATEGORY_IDS,
    ...data.categories.map((c) => c.id),
  ]);
  const cards = new Set(data.cards.map((c) => c.id));
  const routines = new Set(data.routines.map((r) => r.id));
  const zones = new Set(data.zones.map((z) => z.id));
  const link = (table: ListEntity, id: string, field: string): ImportError => ({
    code: 'brokenLink',
    table,
    id,
    field,
  });
  for (const c of data.cards) {
    if (!categories.has(c.categoryId)) return link('cards', c.id, 'categoryId');
    if (c.routineId !== null && !routines.has(c.routineId)) return link('cards', c.id, 'routineId');
    if (c.zoneId !== null && !zones.has(c.zoneId)) return link('cards', c.id, 'zoneId');
    if (c.projectId !== null && !cards.has(c.projectId)) return link('cards', c.id, 'projectId');
  }
  for (const r of data.completions) {
    if (!cards.has(r.cardId)) return link('completions', r.id, 'cardId');
  }
  for (const r of data.routines) {
    if (r.cardIds.some((id) => !cards.has(id))) return link('routines', r.id, 'cardIds');
  }
  for (const z of data.zones) {
    if (z.tasks.some((t) => t.cardId !== null && !cards.has(t.cardId))) {
      return link('zones', z.id, 'tasks');
    }
  }
  return null;
}

/**
 * Replaces all stored data with the backup's. Built-in categories the backup lacks are
 * re-seeded. The migrations must be the ones the database was opened with.
 */
export async function importBackup(
  db: TicklerDb,
  input: unknown,
  ctx: ModelContext,
  migrations: readonly Migration[] = MIGRATIONS,
): Promise<ImportResult> {
  const parsed = parseBackup(input, migrations);
  if (!parsed.ok) return parsed;
  const { data } = parsed;
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await db.settings.put(data.settings, SETTINGS_KEY);
    await db.categories.bulkAdd(data.categories);
    await db.cards.bulkAdd(data.cards);
    await db.completions.bulkAdd(data.completions);
    await db.routines.bulkAdd(data.routines);
    await db.zones.bulkAdd(data.zones);
    if (data.meta.lastOpened !== null) await db.meta.put(data.meta.lastOpened, 'lastOpened');
    if (data.meta.reviewDoneOn !== null) {
      await db.meta.put(data.meta.reviewDoneOn, 'reviewDoneOn');
    }
    await seed(db, ctx);
  });
  return {
    ok: true,
    fromVersion: parsed.fromVersion,
    counts: {
      categories: data.categories.length,
      cards: data.cards.length,
      completions: data.completions.length,
      routines: data.routines.length,
      zones: data.zones.length,
    },
  };
}
