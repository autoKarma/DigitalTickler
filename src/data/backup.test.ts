import {
  checklistItem,
  createCard,
  createCompletion,
  createCustomCategory,
  createRoutine,
  createZone,
  defaultSettings,
  SCHEMA_VERSION,
  localDate,
  zoneTask,
} from '@domain/model';
import { freshDb, testCtx } from '../test/db';
import {
  BACKUP_APP,
  backupToJson,
  exportBackup,
  importBackup,
  parseBackup,
  type Backup,
} from './backup';
import { SETTINGS_KEY, type TicklerDb } from './db';
import { createRepositories } from './repositories';
import { MIGRATIONS, type Migration } from './schema';

const d = localDate;
const ctx = testCtx();

/** A database with one of everything, linked together. */
async function populated(): Promise<TicklerDb> {
  const db = await freshDb();
  const repos = createRepositories(db);
  await repos.settings.save({ ...defaultSettings(), cardsPerView: 6, firstRunDone: true });
  const garden = createCustomCategory(
    { name: 'Garden', kind: 'recurring', color: '#a3d9a5', defaultFrequency: 'weekly', order: 5 },
    ctx,
  );
  await repos.categories.save(garden);
  const zone = createZone({ name: 'Kitchen' }, ctx);
  await repos.zones.save(zone);
  const daily = createCard(
    { categoryId: 'daily', title: 'Make bed', status: 'active', zoneId: zone.id },
    ctx,
  );
  const project = createCard(
    {
      categoryId: 'project',
      title: 'Paint fence',
      status: 'active',
      details: [checklistItem('Buy paint', ctx)],
    },
    ctx,
  );
  const sub = createCard(
    { categoryId: 'oneTime', title: 'Buy paint', status: 'active', projectId: project.id },
    ctx,
  );
  const water = createCard(
    {
      categoryId: garden.id,
      title: 'Water',
      status: 'active',
      tabId: 'mon',
      recurrence: {
        freq: 'weekly',
        interval: 1,
        byWeekday: [1],
        start: d('2026-11-30'),
        end: { type: 'never' },
      },
    },
    ctx,
  );
  await repos.cards.saveMany([daily, project, sub, water]);
  await repos.zones.save({
    ...zone,
    tasks: [{ ...zoneTask('Wipe', 'daily', ctx), cardId: daily.id }],
  });
  await repos.routines.save(createRoutine({ name: 'Morning', cardIds: [daily.id] }, ctx));
  await repos.completions.save(
    createCompletion({ cardId: daily.id, date: d('2026-12-02'), outcome: 'completed' }, ctx),
  );
  await repos.meta.setLastOpened(d('2026-12-02'));
  await repos.meta.setReviewDoneOn(d('2026-11-29'));
  return db;
}

/** Everything stored, for comparing two databases. */
async function snapshot(db: TicklerDb) {
  return (await exportBackup(db, ctx.clock)).data;
}

function backupOf(data: Record<string, unknown>, extra: Record<string, unknown> = {}) {
  return {
    app: BACKUP_APP,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: '2026-12-03T12:00:00.000Z',
    data,
    ...extra,
  };
}

describe('export', () => {
  it('includes every table, the schema version and the time', async () => {
    const backup = await exportBackup(await populated(), ctx.clock);
    expect(backup).toMatchObject({
      app: BACKUP_APP,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: '2026-12-03T12:00:00.000Z',
    });
    expect(backup.data.settings.cardsPerView).toBe(6);
    expect(backup.data.categories).toHaveLength(6);
    expect(backup.data.cards).toHaveLength(4);
    expect(backup.data.completions).toHaveLength(1);
    expect(backup.data.routines).toHaveLength(1);
    expect(backup.data.zones).toHaveLength(1);
    expect(backup.data.meta.lastOpened).toBe('2026-12-02');
    expect(backup.data.meta.reviewDoneOn).toBe('2026-11-29');
  });
});

describe('export → import round-trip', () => {
  it('restores identical data into an empty database', async () => {
    const source = await populated();
    const json = backupToJson(await exportBackup(source, ctx.clock));
    const target = await freshDb();
    const result = await importBackup(target, json, ctx);
    expect(result).toEqual({
      ok: true,
      fromVersion: SCHEMA_VERSION,
      counts: { categories: 6, cards: 4, completions: 1, routines: 1, zones: 1 },
    });
    expect(await snapshot(target)).toEqual(await snapshot(source));
  });

  it('replaces everything that was there before (D-067)', async () => {
    const backup = await exportBackup(await populated(), ctx.clock);
    const target = await freshDb();
    const repos = createRepositories(target);
    const extra = createCard(
      { categoryId: 'idea', title: 'Not in the backup', status: 'active' },
      ctx,
    );
    await repos.cards.save(extra);
    await repos.meta.setLastOpened(d('2026-12-03'));

    await importBackup(target, backup, ctx);
    expect(await repos.cards.get(extra.id)).toBeUndefined();
    expect(await repos.cards.list()).toHaveLength(4);
    expect(await repos.meta.lastOpened()).toBe('2026-12-02');
  });

  it('clears lastOpened when the backup has none, and re-seeds missing built-ins', async () => {
    const empty = await exportBackup(await freshDb(), ctx.clock);
    const data = {
      ...empty.data,
      categories: empty.data.categories.filter((c) => c.id !== 'idea'),
    };
    const target = await populated();
    await importBackup(target, backupOf(data), ctx);
    const repos = createRepositories(target);
    expect(await repos.meta.lastOpened()).toBeNull();
    expect(await repos.cards.list()).toEqual([]);
    expect((await repos.categories.list()).map((c) => c.id)).toContain('idea');
  });
});

describe('importing an older backup', () => {
  const NEXT = SCHEMA_VERSION + 1;
  const V_NEXT: Migration = {
    version: NEXT,
    stores: {
      cards: 'id, status, categoryId, tabId, dueDate, routineId, zoneId, projectId, priority',
    },
    upgrade: { cards: (card) => ({ ...card, priority: 0 }) },
  };

  it('migrates an older backup with the same transforms as the database', async () => {
    const older = await exportBackup(await populated(), ctx.clock);
    const target = await freshDb({ migrations: [...MIGRATIONS, V_NEXT] });
    const result = await importBackup(target, backupToJson(older), ctx, [...MIGRATIONS, V_NEXT]);
    expect(result).toMatchObject({ ok: true, fromVersion: SCHEMA_VERSION });
    const cards = (await target.cards.toArray()) as unknown as { priority: number }[];
    expect(cards.map((c) => c.priority)).toEqual([0, 0, 0, 0]);
    expect((await createRepositories(target).settings.get()).schemaVersion).toBe(NEXT);
  });

  it('imports a v1 backup, whose cards have no metrics reset or moved-from date (D-090, D-091)', async () => {
    const current = await exportBackup(await populated(), ctx.clock);
    const cards = current.data.cards.map((card) => {
      const old: Record<string, unknown> = { ...card };
      delete old.metricsResetOn;
      delete old.movedFrom;
      return old;
    });
    const v1 = { ...current, schemaVersion: 1, data: { ...current.data, cards } };
    const target = await freshDb();
    expect(await importBackup(target, backupToJson(v1 as never), ctx)).toMatchObject({
      ok: true,
      fromVersion: 1,
    });
    const restored = await target.cards.toArray();
    expect(restored).toHaveLength(4);
    expect(restored.every((c) => c.metricsResetOn === null && c.movedFrom === null)).toBe(true);
  });

  it('imports a v11 backup: everything in the middle area of Today, with the usual names (D-182)', async () => {
    const current = await exportBackup(await populated(), ctx.clock);
    const strip = (record: object) => {
      const old: Record<string, unknown> = { ...record };
      delete old.dayPart;
      delete old.dayPlace;
      delete old.dayPartNames;
      return old;
    };
    const v11 = {
      ...current,
      schemaVersion: 11,
      data: {
        ...current.data,
        settings: { ...strip(current.data.settings), schemaVersion: 11 },
        cards: current.data.cards.map(strip),
        routines: current.data.routines.map(strip),
      },
    };
    const target = await freshDb();
    expect(await importBackup(target, backupToJson(v11 as never), ctx)).toMatchObject({
      ok: true,
      fromVersion: 11,
    });
    const cards = await target.cards.toArray();
    expect(cards.every((c) => c.dayPart === null && c.dayPlace === null)).toBe(true);
    const routines = await target.routines.toArray();
    expect(routines.every((r) => r.dayPart === null && r.dayPlace === null)).toBe(true);
    expect((await target.settings.get(SETTINGS_KEY))?.dayPartNames).toEqual({
      morning: 'Morning',
      afternoon: 'Afternoon',
      evening: 'Evening',
    });
  });

  it('keeps a card’s remembered area through an export and import (D-182)', async () => {
    const db = await populated();
    const card = (await db.cards.toArray()).at(0);
    if (!card) throw new Error('no card');
    await db.cards.put({ ...card, dayPart: 'evening', dayPlace: 2 });
    const target = await freshDb();
    await importBackup(target, backupToJson(await exportBackup(db, ctx.clock)), ctx);
    expect(await target.cards.get(card.id)).toMatchObject({ dayPart: 'evening', dayPlace: 2 });
  });

  it('imports a v12 backup: no card is a follow-up (D-191)', async () => {
    const current = await exportBackup(await populated(), ctx.clock);
    const strip = (record: object) => {
      const old: Record<string, unknown> = { ...record };
      delete old.followUpOf;
      return old;
    };
    const v12 = {
      ...current,
      schemaVersion: 12,
      data: {
        ...current.data,
        settings: { ...current.data.settings, schemaVersion: 12 },
        cards: current.data.cards.map(strip),
      },
    };
    const target = await freshDb();
    expect(await importBackup(target, backupToJson(v12 as never), ctx)).toMatchObject({
      ok: true,
      fromVersion: 12,
    });
    const cards = await target.cards.toArray();
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.every((c) => c.followUpOf === null)).toBe(true);
  });

  it('keeps a follow-up link through an export and import, even to a deleted card (D-191)', async () => {
    const db = await populated();
    const [first, second] = await db.cards.toArray();
    if (!first || !second) throw new Error('need two cards');
    await db.cards.put({ ...second, followUpOf: first.id });
    await db.cards.put({ ...first, followUpOf: 'deleted-card' });
    const target = await freshDb();
    await importBackup(target, backupToJson(await exportBackup(db, ctx.clock)), ctx);
    expect(await target.cards.get(second.id)).toMatchObject({ followUpOf: first.id });
    expect(await target.cards.get(first.id)).toMatchObject({ followUpOf: 'deleted-card' });
  });

  it('refuses a backup with a card that follows itself up (D-191)', async () => {
    const backup = await exportBackup(await populated(), ctx.clock);
    const [card, ...rest] = backup.data.cards;
    if (!card) throw new Error('no card');
    const broken = {
      ...backup,
      data: { ...backup.data, cards: [{ ...card, followUpOf: card.id }, ...rest] },
    };
    const target = await freshDb();
    expect(await importBackup(target, backupToJson(broken), ctx)).toMatchObject({ ok: false });
  });

  it('imports a v2 backup, whose metrics settings have no display (part 4.3)', async () => {
    const current = await exportBackup(await populated(), ctx.clock);
    const settings = current.data.settings as unknown as Record<string, unknown>;
    const metrics: Record<string, unknown> = { ...current.data.settings.metrics };
    delete metrics.display;
    const v2 = {
      ...current,
      schemaVersion: 2,
      data: { ...current.data, settings: { ...settings, schemaVersion: 2, metrics } },
    };
    const target = await freshDb();
    expect(await importBackup(target, backupToJson(v2 as never), ctx)).toMatchObject({
      ok: true,
      fromVersion: 2,
    });
    expect((await target.settings.get(SETTINGS_KEY))?.metrics.display).toBe('ratio');
  });

  it('reports a malformed record when an upgrade throws on it', () => {
    const throwing: Migration = {
      version: SCHEMA_VERSION + 1,
      stores: {},
      upgrade: {
        zones: () => {
          throw new Error('bad');
        },
      },
    };
    const result = parseBackup(backupOf({ ...validData(), zones: [{}] }), [
      ...MIGRATIONS,
      throwing,
    ]);
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'invalidRecord',
        table: 'zones',
        index: 0,
        problems: [{ code: 'malformed', field: '' }],
      },
    });
  });
});

function validData(): Record<string, unknown> {
  return {
    settings: defaultSettings(),
    categories: [],
    cards: [],
    completions: [],
    routines: [],
    zones: [],
    meta: { lastOpened: null, reviewDoneOn: null },
  };
}

describe('refused imports', () => {
  const card = createCard({ categoryId: 'oneTime', title: 'x', status: 'active' }, ctx);

  it.each([
    ['not JSON', '{oops', { code: 'invalidJson' }],
    [
      'another app',
      JSON.stringify({ app: 'other', schemaVersion: 1, data: {} }),
      { code: 'notABackup' },
    ],
    ['no data', { app: BACKUP_APP, schemaVersion: 1 }, { code: 'notABackup' }],
    ['a list', [], { code: 'notABackup' }],
    [
      'a newer version',
      backupOf(validData(), { schemaVersion: SCHEMA_VERSION + 1 }),
      { code: 'newerVersion', version: SCHEMA_VERSION + 1 },
    ],
    [
      'version 0',
      backupOf(validData(), { schemaVersion: 0 }),
      { code: 'unsupportedVersion', version: 0 },
    ],
    [
      'a text version',
      backupOf(validData(), { schemaVersion: '1' }),
      { code: 'unsupportedVersion', version: '1' },
    ],
    [
      'missing settings',
      backupOf({ ...validData(), settings: undefined }),
      {
        code: 'invalidRecord',
        table: 'settings',
        index: 0,
        problems: [{ code: 'notAnObject', field: '' }],
      },
    ],
    [
      'invalid settings',
      backupOf({ ...validData(), settings: { ...defaultSettings(), mode: 'chaos' } }),
      {
        code: 'invalidRecord',
        table: 'settings',
        index: 0,
        problems: [{ code: 'invalidMode', field: 'mode' }],
      },
    ],
    [
      'a table that is not a list',
      backupOf({ ...validData(), cards: {} }),
      {
        code: 'invalidRecord',
        table: 'cards',
        index: -1,
        problems: [{ code: 'notAList', field: 'cards' }],
      },
    ],
    [
      'a card missing a field',
      backupOf({
        ...validData(),
        cards: [{ ...card, title: undefined, needsReschedule: undefined }].map(stripUndefined),
      }),
      {
        code: 'invalidRecord',
        table: 'cards',
        index: 0,
        problems: [
          { code: 'missingField', field: 'title' },
          { code: 'missingField', field: 'needsReschedule' },
        ],
      },
    ],
    [
      'a card with an empty id',
      backupOf({ ...validData(), cards: [{ ...card, id: '' }] }),
      {
        code: 'invalidRecord',
        table: 'cards',
        index: 0,
        problems: [{ code: 'invalidId', field: 'id' }],
      },
    ],
    [
      'a card with a field of the wrong type',
      backupOf({ ...validData(), cards: [{ ...card, details: 'oops' }] }),
      {
        code: 'invalidRecord',
        table: 'cards',
        index: 0,
        problems: [{ code: 'malformed', field: '' }],
      },
    ],
    [
      'an invalid completion',
      backupOf({
        ...validData(),
        cards: [card],
        completions: [
          {
            ...createCompletion(
              { cardId: card.id, date: d('2026-12-01'), outcome: 'completed' },
              ctx,
            ),
            date: '1 Dec',
          },
        ],
      }),
      {
        code: 'invalidRecord',
        table: 'completions',
        index: 0,
        problems: [{ code: 'invalidDate', field: 'date' }],
      },
    ],
    [
      'a duplicate id',
      backupOf({ ...validData(), cards: [card, card] }),
      { code: 'duplicateId', table: 'cards', id: card.id },
    ],
    [
      'a bad lastOpened',
      backupOf({ ...validData(), meta: { lastOpened: 'yesterday' } }),
      {
        code: 'invalidRecord',
        table: 'meta',
        index: 0,
        problems: [{ code: 'invalidDate', field: 'lastOpened' }],
      },
    ],
    [
      'a bad reviewDoneOn',
      backupOf({ ...validData(), meta: { lastOpened: null, reviewDoneOn: 'Sunday' } }),
      {
        code: 'invalidRecord',
        table: 'meta',
        index: 0,
        problems: [{ code: 'invalidDate', field: 'reviewDoneOn' }],
      },
    ],
  ])('refuses %s', async (_name, input, error) => {
    const db = await populated();
    const before = await snapshot(db);
    expect(await importBackup(db, input, ctx)).toEqual({ ok: false, error });
    expect(await snapshot(db)).toEqual(before);
  });

  it.each([
    ['cards', { ...card, categoryId: 'gone' }, 'categoryId'],
    ['cards', { ...card, routineId: 'gone' }, 'routineId'],
    ['cards', { ...card, zoneId: 'gone' }, 'zoneId'],
    ['cards', { ...card, projectId: 'gone' }, 'projectId'],
  ])('refuses a card whose %s link is broken (%#)', (_t, broken, field) => {
    const result = parseBackup(backupOf({ ...validData(), cards: [broken] }));
    expect(result).toEqual({
      ok: false,
      error: { code: 'brokenLink', table: 'cards', id: card.id, field },
    });
  });

  it('refuses completions, routines and zone tasks that point at missing cards', () => {
    const completion = createCompletion(
      { cardId: 'gone', date: d('2026-12-01'), outcome: 'completed' },
      ctx,
    );
    const routine = createRoutine({ name: 'R', cardIds: ['gone'] }, ctx);
    const zone = createZone({ name: 'Z' }, ctx);
    const zoneWithTask = { ...zone, tasks: [{ ...zoneTask('T', 'weekly', ctx), cardId: 'gone' }] };
    const errorFor = (data: Record<string, unknown>) => {
      const result = parseBackup(backupOf({ ...validData(), ...data }));
      return result.ok ? null : result.error;
    };
    expect(errorFor({ completions: [completion] })).toMatchObject({
      table: 'completions',
      field: 'cardId',
    });
    expect(errorFor({ routines: [routine] })).toMatchObject({
      table: 'routines',
      field: 'cardIds',
    });
    expect(errorFor({ zones: [zoneWithTask] })).toMatchObject({ table: 'zones', field: 'tasks' });
    expect(errorFor({ zones: [zone], meta: undefined })).toBeNull();
  });
});

function stripUndefined<T extends object>(record: T): T {
  return Object.fromEntries(Object.entries(record).filter(([, v]) => v !== undefined)) as T;
}

// Keep the `Backup` type honest: an export must satisfy it without casts.
export type _ExportIsBackup =
  Awaited<ReturnType<typeof exportBackup>> extends Backup ? true : never;

describe('the backup repository (part 7.3c)', () => {
  it('reads the time a backup was exported, or null when it has none', () => {
    const parsed = parseBackup(backupOf(validEmpty()));
    expect(parsed.ok && parsed.exportedAt).toBe('2026-12-03T12:00:00.000Z');
    const undated = parseBackup(backupOf(validEmpty(), { exportedAt: 42 }));
    expect(undated.ok && undated.exportedAt).toBeNull();
  });

  it('remembers when the data was last exported', async () => {
    const repos = createRepositories(await freshDb());
    expect(await repos.meta.lastExported()).toBeNull();
    await repos.meta.setLastExported('2026-12-03T12:00:00.000Z');
    expect(await repos.meta.lastExported()).toBe('2026-12-03T12:00:00.000Z');
  });

  it('replaces the data but keeps when it was last exported', async () => {
    const target = createRepositories(await freshDb());
    await target.meta.setLastExported('2026-12-01T08:00:00.000Z');
    const backup = await exportBackup(await populated(), ctx.clock);
    const result = await target.backup.replace(backupToJson(backup), ctx);
    expect(result.ok).toBe(true);
    expect(await target.cards.list()).toHaveLength(4);
    expect(await target.meta.lastExported()).toBe('2026-12-01T08:00:00.000Z');
  });

  it('keeps the later finished weekly review, the backup’s or this device’s (D-185)', async () => {
    const backup = await exportBackup(await populated(), ctx.clock); // finished Nov 29
    const json = backupToJson(backup);

    const later = createRepositories(await freshDb());
    await later.meta.setReviewDoneOn(d('2026-12-06'));
    expect((await later.backup.replace(json, ctx)).ok).toBe(true);
    expect(await later.meta.reviewDoneOn()).toBe('2026-12-06');

    const earlier = createRepositories(await freshDb());
    await earlier.meta.setReviewDoneOn(d('2026-11-22'));
    expect((await earlier.backup.replace(json, ctx)).ok).toBe(true);
    expect(await earlier.meta.reviewDoneOn()).toBe('2026-11-29');

    // A backup from before reviews were kept in backups.
    const old = { ...backup, data: { ...backup.data, meta: { lastOpened: d('2026-12-02') } } };
    const device = createRepositories(await freshDb());
    await device.meta.setReviewDoneOn(d('2026-12-06'));
    expect((await device.backup.replace(JSON.stringify(old), ctx)).ok).toBe(true);
    expect(await device.meta.reviewDoneOn()).toBe('2026-12-06');
  });

  it('a refused import changes nothing', async () => {
    const db = await populated();
    const repos = createRepositories(db);
    const before = await snapshot(db);
    expect(await repos.backup.replace('not json', ctx)).toEqual({
      ok: false,
      error: { code: 'invalidJson' },
    });
    expect(await snapshot(db)).toEqual(before);
  });

  it('a snapshot puts everything back, the Today table and catch-up included (Undo)', async () => {
    const db = await populated();
    const repos = createRepositories(db);
    await repos.meta.setCatchUpFrom(d('2026-11-30'));
    const before = await snapshot(db);
    const saved = await repos.backup.snapshot(ctx.clock);

    await repos.backup.replace(JSON.stringify(backupOf(validEmpty())), ctx);
    expect(await repos.cards.list()).toHaveLength(0);

    await repos.backup.restore(saved, ctx);
    expect(await snapshot(db)).toEqual(before);
    expect(await repos.meta.catchUpFrom()).toBe('2026-11-30');
  });
});

/** The smallest valid backup data: default settings and nothing else. */
function validEmpty(): Record<string, unknown> {
  return {
    settings: defaultSettings(),
    categories: [],
    cards: [],
    completions: [],
    routines: [],
    zones: [],
    meta: { lastOpened: null, reviewDoneOn: null },
  };
}
