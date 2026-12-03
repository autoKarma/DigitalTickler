import { createCard, defaultSettings, SCHEMA_VERSION } from '@domain/model';
import { freshDb, memoryIdb, rawDb, testCtx } from '../test/db';
import { MIGRATIONS, latestVersion, upgradeFor, type Migration } from './schema';
import { DEFAULT_DB_NAME, SETTINGS_KEY } from './db';
import { openDatabase, seed } from './seed';

/** A made-up version 2: cards gain `priority`, and get an index on it. */
const V2: Migration = {
  version: 2,
  stores: {
    cards: 'id, status, categoryId, tabId, dueDate, routineId, zoneId, projectId, priority',
  },
  upgrade: { cards: (card) => ({ ...card, priority: card.title === 'Urgent' ? 1 : 0 }) },
};
const WITH_V2 = [...MIGRATIONS, V2];

describe('schema', () => {
  it('ends at the domain SCHEMA_VERSION', () => {
    expect(latestVersion(MIGRATIONS)).toBe(SCHEMA_VERSION);
  });

  it('needs at least one migration', () => {
    expect(() => latestVersion([])).toThrow(RangeError);
  });

  it('composes upgrades and stamps the settings version', () => {
    const V3: Migration = {
      version: 3,
      stores: {},
      upgrade: { cards: (c) => ({ ...c, v3: true }) },
    };
    const all = [...WITH_V2, V3];
    expect(upgradeFor('cards', 1, all)({ title: 'Urgent' })).toEqual({
      title: 'Urgent',
      priority: 1,
      v3: true,
    });
    expect(upgradeFor('cards', 2, all)({ title: 'x' })).toEqual({ title: 'x', v3: true });
    expect(upgradeFor('settings', 1, all)({ schemaVersion: 1 })).toEqual({ schemaVersion: 3 });
    expect(upgradeFor('zones', 3, all)({ id: 'z' })).toEqual({ id: 'z' });
  });
});

describe('opening and seeding', () => {
  it('creates the database with default settings and the built-in categories', async () => {
    const db = await freshDb();
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect(await db.settings.get(SETTINGS_KEY)).toEqual(defaultSettings());
    const categories = await db.categories.orderBy('order').toArray();
    expect(categories.map((c) => c.id)).toEqual([
      'daily',
      'recurring',
      'oneTime',
      'idea',
      'project',
    ]);
    expect(categories.every((c) => c.builtIn)).toBe(true);
  });

  it('uses the app database name by default', async () => {
    const db = await openDatabase(testCtx(), { dexie: memoryIdb() });
    expect(db.name).toBe(DEFAULT_DB_NAME);
  });

  it('seeds only once and never overwrites changes', async () => {
    const dexie = memoryIdb();
    const first = await freshDb({ dexie });
    await first.settings.put({ ...defaultSettings(), cardsPerView: 5 }, SETTINGS_KEY);
    await first.categories.update('idea', { name: 'Someday' });
    first.close();

    const again = await freshDb({ dexie });
    expect((await again.settings.get(SETTINGS_KEY))?.cardsPerView).toBe(5);
    expect((await again.categories.get('idea'))?.name).toBe('Someday');
    expect(await again.categories.count()).toBe(5);
  });

  it('restores a missing built-in category', async () => {
    const db = await freshDb();
    await db.categories.delete('project');
    await seed(db, testCtx());
    expect(await db.categories.get('project')).toBeDefined();
    expect(await db.categories.count()).toBe(5);
  });
});

describe('migration from v1', () => {
  it('upgrades stored records and indexes when a newer version opens the database', async () => {
    const dexie = memoryIdb();
    const v1 = await freshDb({ dexie });
    const ctx = testCtx();
    await v1.cards.bulkAdd([
      createCard({ categoryId: 'oneTime', title: 'Urgent' }, ctx),
      createCard({ categoryId: 'oneTime', title: 'Later' }, ctx),
    ]);
    v1.close();

    const v2 = await freshDb({ dexie, migrations: WITH_V2 });
    expect(v2.verno).toBe(2);
    const cards = (await v2.cards.toArray()) as unknown as { title: string; priority: number }[];
    expect(cards.map((c) => [c.title, c.priority])).toEqual(
      expect.arrayContaining([
        ['Urgent', 1],
        ['Later', 0],
      ]),
    );
    expect(
      await v2.cards
        .where('priority' as never)
        .equals(1)
        .count(),
    ).toBe(1);
    expect((await v2.settings.get(SETTINGS_KEY))?.schemaVersion).toBe(2);
  });

  it('leaves a v1 database alone when opened with v1', async () => {
    const dexie = memoryIdb();
    (await freshDb({ dexie })).close();
    const db = rawDb(dexie);
    await db.open();
    expect(db.verno).toBe(1);
    expect((await db.settings.get(SETTINGS_KEY))?.schemaVersion).toBe(1);
  });
});
