/**
 * The stored schema and its migrations (D-066).
 *
 * Each migration is one schema version. `stores` holds the Dexie index specs that change
 * in that version (Dexie keeps the rest). `upgrade` holds pure per-record transforms, one
 * per table. The same transforms upgrade the live database (in Dexie's upgrade
 * transaction) and old JSON backups (in `backup.ts`), so the two can never drift apart.
 */

/** Every stored table. `settings` and `meta` use outbound keys (see `db.ts`). */
export const TABLE_NAMES = [
  'settings',
  'categories',
  'cards',
  'completions',
  'routines',
  'zones',
  'meta',
] as const;
export type TableName = (typeof TABLE_NAMES)[number];

/** A stored record before it is typed: what a migration sees. */
export type StoredRecord = Record<string, unknown>;
export type RecordUpgrade = (record: StoredRecord) => StoredRecord;

export interface Migration {
  version: number;
  /** Dexie index specs for tables added or changed in this version; null drops a table. */
  stores: Partial<Record<TableName, string | null>>;
  /** Per-table record transforms from the previous version to this one. */
  upgrade?: Partial<Record<TableName, RecordUpgrade>>;
}

/**
 * Version 1, the baseline.
 * - Cards are indexed by what the Today view, filing and projects look up.
 * - Completions have a compound `[cardId+date]` index for metrics and catch-up (2.4 notes).
 * - Booleans (e.g. `needsReschedule`) are not valid IndexedDB keys, so they aren't indexed.
 */
const V1: Migration = {
  version: 1,
  stores: {
    settings: '',
    categories: 'id, order',
    cards: 'id, status, categoryId, tabId, dueDate, routineId, zoneId, projectId',
    completions: 'id, cardId, date, [cardId+date]',
    routines: 'id',
    zones: 'id',
    meta: '',
  },
};

/**
 * Version 2 (part 4.1), no index changes. Cards gain:
 * - `metricsResetOn`, the day their metrics were last reset by hand (D-090): never;
 * - `movedFrom`, the occurrence a moved recurring card stands in for (D-091): none.
 */
const V2: Migration = {
  version: 2,
  stores: {},
  upgrade: { cards: (card) => ({ metricsResetOn: null, movedFrom: null, ...card }) },
};

/**
 * Version 3 (part 4.3), no index changes. The metrics settings gain `display`, ratio or
 * percentage: ratio, as before (D-093).
 */
const V3: Migration = {
  version: 3,
  stores: {},
  upgrade: {
    settings: (settings) => ({
      ...settings,
      metrics: { display: 'ratio', ...(settings.metrics as StoredRecord | undefined) },
    }),
  },
};

/**
 * Version 4 (part 5.2a), no index changes. Settings gain `routineTextSize`, the item text
 * size on routine cards: medium (D-108).
 */
const V4: Migration = {
  version: 4,
  stores: {},
  upgrade: { settings: (settings) => ({ routineTextSize: 'medium', ...settings }) },
};

/**
 * Version 5 (part 6.4), no index changes. Settings gain `folderView`, how an opened folder
 * in the card box shows its cards: card faces.
 */
const V5: Migration = {
  version: 5,
  stores: {},
  upgrade: { settings: (settings) => ({ folderView: 'cards', ...settings }) },
};

/**
 * Version 6 (part 7.1), no index changes. Cards gain `pulledFrom`, the occurrence a recurring
 * card was pulled to an earlier day from (D-102): none.
 */
const V6: Migration = {
  version: 6,
  stores: {},
  upgrade: { cards: (card) => ({ pulledFrom: null, ...card }) },
};

/**
 * Version 7 (part 7.2a), no index changes. Settings gain `cardsView`, how the Cards page
 * shows every card: a list.
 */
const V7: Migration = {
  version: 7,
  stores: {},
  upgrade: { settings: (settings) => ({ cardsView: 'list', ...settings }) },
};

/**
 * Version 8 (part 7.2c), no index changes. Cards gain `pauses`, the times a daily or
 * recurring card was paused (D-136): none.
 */
const V8: Migration = {
  version: 8,
  stores: {},
  upgrade: { cards: (card) => ({ pauses: [], ...card }) },
};

/**
 * Version 9 (part 7.2d), no index changes. Cards gain `color`, their own paper color
 * (D-141): none, so they keep their type's color.
 */
const V9: Migration = {
  version: 9,
  stores: {},
  upgrade: { cards: (card) => ({ color: null, ...card }) },
};

/**
 * Version 10 (part 7.3a), no index changes. Routine cards can follow the card text size
 * (D-148). Medium was the default and is the same as 100%, so it becomes `asCards`; a small
 * or large size the user picked stays.
 */
const V10: Migration = {
  version: 10,
  stores: {},
  upgrade: {
    settings: (settings) =>
      settings.routineTextSize === 'medium'
        ? { ...settings, routineTextSize: 'asCards' }
        : settings,
  },
};

/**
 * Version 11 (parts 9.3–9.4), no index changes. Cards gain `nudgedAt`, when the "hard to
 * start" question was last asked about them (D-170): never. Settings gain `hardToStart`
 * (D-171): asked, after 3 skips.
 */
const V11: Migration = {
  version: 11,
  stores: {},
  upgrade: {
    cards: (card) => ({ nudgedAt: null, ...card }),
    settings: (settings) => ({ hardToStart: { ask: true, afterSkips: 3 }, ...settings }),
  },
};

/**
 * Version 12 (part 11.4a), no index changes. Morning, afternoon and evening on Today
 * (D-182): cards and routines gain `dayPart` and `dayPlace`, none (the middle area, in the
 * old order); settings gain the areas' names, and the choice rows off (D-186).
 */
const V12: Migration = {
  version: 12,
  stores: {},
  upgrade: {
    cards: (card) => ({ dayPart: null, dayPlace: null, ...card }),
    routines: (routine) => ({ dayPart: null, dayPlace: null, ...routine }),
    settings: (settings) => ({
      dayPartNames: { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' },
      dayPartChoices: false,
      ...settings,
    }),
  },
};

/**
 * Version 13 (part 12.1), no index changes. Cards gain `followUpOf`, the card they follow
 * up (D-191): none. The follow-ups of a card are found among the cards already in memory,
 * so the field needs no index.
 */
const V13: Migration = {
  version: 13,
  stores: {},
  upgrade: { cards: (card) => ({ followUpOf: null, ...card }) },
};

/** All migrations, oldest first. The last one's version must equal `SCHEMA_VERSION`. */
export const MIGRATIONS: readonly Migration[] = [
  V1,
  V2,
  V3,
  V4,
  V5,
  V6,
  V7,
  V8,
  V9,
  V10,
  V11,
  V12,
  V13,
];

export function latestVersion(migrations: readonly Migration[]): number {
  const last = migrations.at(-1);
  if (!last) throw new RangeError('At least one migration is required.');
  return last.version;
}

/** The upgrade for one table, from version `from` to the latest, composed. */
export function upgradeFor(
  table: TableName,
  from: number,
  migrations: readonly Migration[],
): RecordUpgrade {
  const steps = migrations.filter((m) => m.version > from);
  return (record) =>
    steps.reduce((rec, m) => {
      const next = m.upgrade?.[table]?.(rec) ?? rec;
      return table === 'settings' ? { ...next, schemaVersion: m.version } : next;
    }, record);
}
