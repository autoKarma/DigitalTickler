import { createCard, defaultSettings, SCHEMA_VERSION } from '@domain/model';
import { freshDb, memoryIdb, rawDb, testCtx } from '../test/db';
import { MIGRATIONS, latestVersion, upgradeFor, type Migration } from './schema';
import { DEFAULT_DB_NAME, SETTINGS_KEY } from './db';
import { openDatabase, seed } from './seed';

/** A made-up next version: cards gain `priority`, and get an index on it. */
const NEXT = SCHEMA_VERSION + 1;
const V_NEXT: Migration = {
  version: NEXT,
  stores: {
    cards: 'id, status, categoryId, tabId, dueDate, routineId, zoneId, projectId, priority',
  },
  upgrade: { cards: (card) => ({ ...card, priority: card.title === 'Urgent' ? 1 : 0 }) },
};
const WITH_NEXT = [...MIGRATIONS, V_NEXT];

describe('schema', () => {
  it('ends at the domain SCHEMA_VERSION', () => {
    expect(latestVersion(MIGRATIONS)).toBe(SCHEMA_VERSION);
  });

  it('needs at least one migration', () => {
    expect(() => latestVersion([])).toThrow(RangeError);
  });

  it('composes upgrades and stamps the settings version', () => {
    const steps: Migration[] = [
      { version: 1, stores: {} },
      { version: 2, stores: {}, upgrade: { cards: (c) => ({ ...c, v2: true }) } },
      { version: 3, stores: {}, upgrade: { cards: (c) => ({ ...c, v3: true }) } },
    ];
    expect(upgradeFor('cards', 1, steps)({ title: 'x' })).toEqual({
      title: 'x',
      v2: true,
      v3: true,
    });
    expect(upgradeFor('cards', 2, steps)({ title: 'x' })).toEqual({ title: 'x', v3: true });
    expect(upgradeFor('settings', 1, steps)({ schemaVersion: 1 })).toEqual({ schemaVersion: 3 });
    expect(upgradeFor('zones', 3, steps)({ id: 'z' })).toEqual({ id: 'z' });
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

describe('migrations', () => {
  it('upgrades stored records and indexes when a newer version opens the database', async () => {
    const dexie = memoryIdb();
    const current = await freshDb({ dexie });
    const ctx = testCtx();
    await current.cards.bulkAdd([
      createCard({ categoryId: 'oneTime', title: 'Urgent' }, ctx),
      createCard({ categoryId: 'oneTime', title: 'Later' }, ctx),
    ]);
    current.close();

    const next = await freshDb({ dexie, migrations: WITH_NEXT });
    expect(next.verno).toBe(NEXT);
    const cards = (await next.cards.toArray()) as unknown as { title: string; priority: number }[];
    expect(cards.map((c) => [c.title, c.priority])).toEqual(
      expect.arrayContaining([
        ['Urgent', 1],
        ['Later', 0],
      ]),
    );
    expect(
      await next.cards
        .where('priority' as never)
        .equals(1)
        .count(),
    ).toBe(1);
    expect((await next.settings.get(SETTINGS_KEY))?.schemaVersion).toBe(NEXT);
  });

  it('leaves a database alone when opened with the same version', async () => {
    const dexie = memoryIdb();
    (await freshDb({ dexie })).close();
    const db = rawDb(dexie);
    await db.open();
    expect(db.verno).toBe(SCHEMA_VERSION);
    expect((await db.settings.get(SETTINGS_KEY))?.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('v3 shows existing metrics as a ratio and keeps the other metrics settings', async () => {
    const dexie = memoryIdb();
    const v2 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 2) });
    const old = (await v2.settings.get(SETTINGS_KEY)) as unknown as Record<string, unknown>;
    const metrics = {
      enabled: false,
      resetInterval: 'year',
      completeColor: '#aa0000',
      skipColor: null,
    };
    await v2.settings.put({ ...old, metrics } as never, SETTINGS_KEY);
    v2.close();

    const v3 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 3) });
    expect(v3.verno).toBe(3);
    const settings = await v3.settings.get(SETTINGS_KEY);
    expect(settings?.schemaVersion).toBe(3);
    expect(settings?.metrics).toEqual({ ...metrics, display: 'ratio' });
  });

  it('v4 gives routine cards medium text and keeps the other settings', async () => {
    const dexie = memoryIdb();
    const v3 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 3) });
    const old = (await v3.settings.get(SETTINGS_KEY)) as unknown as Record<string, unknown>;
    delete old.routineTextSize;
    await v3.settings.put({ ...old, cardsPerView: 6 } as never, SETTINGS_KEY);
    v3.close();

    const v4 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 4) });
    expect(v4.verno).toBe(4);
    const settings = await v4.settings.get(SETTINGS_KEY);
    expect(settings).toMatchObject({
      schemaVersion: 4,
      routineTextSize: 'medium',
      cardsPerView: 6,
    });
  });

  it('v5 shows opened folders as card faces and keeps the other settings', async () => {
    const dexie = memoryIdb();
    const v4 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 4) });
    const old = (await v4.settings.get(SETTINGS_KEY)) as unknown as Record<string, unknown>;
    delete old.folderView;
    await v4.settings.put({ ...old, routineTextSize: 'large' } as never, SETTINGS_KEY);
    v4.close();

    const v5 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 5) });
    expect(v5.verno).toBe(5);
    const settings = await v5.settings.get(SETTINGS_KEY);
    expect(settings).toMatchObject({
      schemaVersion: 5,
      folderView: 'cards',
      routineTextSize: 'large',
    });
  });

  it('v2 gives existing cards empty metrics reset and moved-from dates (D-090, D-091)', async () => {
    const dexie = memoryIdb();
    const v1 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 1) });
    const card = createCard({ categoryId: 'daily' }, testCtx());
    const oldCard: Record<string, unknown> = { ...card };
    delete oldCard.metricsResetOn;
    delete oldCard.movedFrom;
    await v1.cards.add(oldCard as never);
    v1.close();

    const v2 = await freshDb({ dexie });
    expect(v2.verno).toBe(SCHEMA_VERSION);
    const upgraded = await v2.cards.get(card.id);
    expect(upgraded?.metricsResetOn).toBeNull();
    expect(upgraded?.movedFrom).toBeNull();
  });

  it('v2 keeps a reset date that is already there', () => {
    const upgrade = upgradeFor('cards', 1, MIGRATIONS);
    expect(upgrade({ id: 'c', metricsResetOn: '2026-12-01' })).toEqual({
      id: 'c',
      metricsResetOn: '2026-12-01',
      movedFrom: null,
      pulledFrom: null,
      pauses: [],
      color: null,
      nudgedAt: null,
      dayPart: null,
      dayPlace: null,
      followUpOf: null,
    });
  });

  it('v6 gives existing cards no pulled-from date (D-102)', async () => {
    const dexie = memoryIdb();
    const v5 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 5) });
    const card = createCard({ categoryId: 'recurring', title: 'Laundry' }, testCtx());
    const oldCard: Record<string, unknown> = { ...card };
    delete oldCard.pulledFrom;
    await v5.cards.add(oldCard as never);
    v5.close();

    const v6 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 6) });
    expect(v6.verno).toBe(6);
    expect(await v6.cards.get(card.id)).toMatchObject({ title: 'Laundry', pulledFrom: null });
  });

  it('v7 shows the Cards page as a list and keeps the other settings', async () => {
    const dexie = memoryIdb();
    const v6 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 6) });
    const old = (await v6.settings.get(SETTINGS_KEY)) as unknown as Record<string, unknown>;
    delete old.cardsView;
    await v6.settings.put({ ...old, folderView: 'list' } as never, SETTINGS_KEY);
    v6.close();

    const v7 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 7) });
    expect(v7.verno).toBe(7);
    expect(await v7.settings.get(SETTINGS_KEY)).toMatchObject({
      schemaVersion: 7,
      cardsView: 'list',
      folderView: 'list',
    });
  });

  it('v8 gives existing cards no pauses (D-136)', async () => {
    const dexie = memoryIdb();
    const v7 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 7) });
    const card = createCard({ categoryId: 'daily', title: 'Stretch' }, testCtx());
    const oldCard: Record<string, unknown> = { ...card };
    delete oldCard.pauses;
    await v7.cards.add(oldCard as never);
    v7.close();

    const v8 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 8) });
    expect(v8.verno).toBe(8);
    expect(await v8.cards.get(card.id)).toMatchObject({ title: 'Stretch', pauses: [] });
  });

  it('v9 gives existing cards their type’s color and keeps one already set (D-141)', async () => {
    const dexie = memoryIdb();
    const v8 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 8) });
    const card = createCard({ categoryId: 'daily', title: 'Stretch' }, testCtx());
    const oldCard: Record<string, unknown> = { ...card };
    delete oldCard.color;
    await v8.cards.add(oldCard as never);
    v8.close();

    const v9 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 9) });
    expect(v9.verno).toBe(9);
    expect(await v9.cards.get(card.id)).toMatchObject({ title: 'Stretch', color: null });
    expect(upgradeFor('cards', 8, MIGRATIONS)({ id: 'c', color: '#ffcc00' })).toEqual({
      id: 'c',
      color: '#ffcc00',
      nudgedAt: null,
      dayPart: null,
      dayPlace: null,
      followUpOf: null,
    });
  });

  it('v10 lets routine cards that had the default medium text follow the card text size (D-148)', async () => {
    const dexie = memoryIdb();
    const v9 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 9) });
    const old = (await v9.settings.get(SETTINGS_KEY)) as unknown as Record<string, unknown>;
    await v9.settings.put(
      { ...old, routineTextSize: 'medium', cardsPerView: 6 } as never,
      SETTINGS_KEY,
    );
    v9.close();

    const v10 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 10) });
    expect(v10.verno).toBe(10);
    expect(await v10.settings.get(SETTINGS_KEY)).toMatchObject({
      schemaVersion: 10,
      routineTextSize: 'asCards',
      cardsPerView: 6,
    });
  });

  it('v11 gives existing cards no "hard to start" question yet (D-170)', async () => {
    const dexie = memoryIdb();
    const v10 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 10) });
    const card = createCard({ categoryId: 'oneTime', title: 'Taxes' }, testCtx());
    const oldCard: Record<string, unknown> = { ...card };
    delete oldCard.nudgedAt;
    await v10.cards.add(oldCard as never);
    v10.close();

    const v11 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 11) });
    expect(v11.verno).toBe(11);
    expect(await v11.cards.get(card.id)).toMatchObject({ title: 'Taxes', nudgedAt: null });
  });

  it('v11 turns the "hard to start" nudge on, after 3 skips, and keeps a stored choice (D-171)', () => {
    const up = upgradeFor('settings', 10, MIGRATIONS);
    expect(up({ cardsPerView: 8 })).toMatchObject({
      cardsPerView: 8,
      hardToStart: { ask: true, afterSkips: 3 },
    });
    const kept = { ask: false, afterSkips: 5 };
    expect(up({ hardToStart: kept })).toMatchObject({ hardToStart: kept });
  });

  it('v12 puts existing cards and routines in the middle area, in their old order (D-182)', async () => {
    const dexie = memoryIdb();
    const v11 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 11) });
    const card = createCard({ categoryId: 'daily', title: 'Stretch' }, testCtx());
    const oldCard: Record<string, unknown> = { ...card };
    delete oldCard.dayPart;
    delete oldCard.dayPlace;
    await v11.cards.add(oldCard as never);
    await v11.routines.add({
      id: 'r',
      name: 'Morning',
      cardIds: [],
      ownerId: null,
      createdAt: card.createdAt,
      updatedAt: card.createdAt,
    } as never);
    v11.close();

    const v12 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 12) });
    expect(v12.verno).toBe(12);
    expect(await v12.cards.get(card.id)).toMatchObject({ dayPart: null, dayPlace: null });
    expect(await v12.routines.get('r')).toMatchObject({ dayPart: null, dayPlace: null });
    const kept = { id: 'c', dayPart: 'evening', dayPlace: 2 };
    expect(upgradeFor('cards', 11, MIGRATIONS.slice(0, 12))(kept)).toEqual(kept);
  });

  it('v13 gives existing cards no follow-up link, and keeps one already there (D-191)', async () => {
    const dexie = memoryIdb();
    const v12 = await freshDb({ dexie, migrations: MIGRATIONS.slice(0, 12) });
    const card = createCard({ categoryId: 'oneTime', title: 'Call the doctor' }, testCtx());
    const oldCard: Record<string, unknown> = { ...card };
    delete oldCard.followUpOf;
    await v12.cards.add(oldCard as never);
    v12.close();

    const v13 = await freshDb({ dexie });
    expect(v13.verno).toBe(13);
    expect(await v13.cards.get(card.id)).toMatchObject({
      title: 'Call the doctor',
      followUpOf: null,
    });
    const kept = { id: 'c', followUpOf: 'b' };
    expect(upgradeFor('cards', 12, MIGRATIONS)(kept)).toEqual(kept);
  });

  it('v12 names the areas Morning, Afternoon and Evening, and keeps names already set (D-182)', () => {
    const up = upgradeFor('settings', 11, MIGRATIONS.slice(0, 12));
    expect(up({ cardsPerView: 8 })).toMatchObject({
      dayPartNames: { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' },
      dayPartChoices: false,
      schemaVersion: 12,
    });
    const names = { morning: 'Early', afternoon: 'Work', evening: 'Home' };
    expect(up({ dayPartNames: names })).toMatchObject({ dayPartNames: names });
  });

  it('v10 keeps a small or large routine text size the user picked (D-148)', () => {
    const up = upgradeFor('settings', 9, MIGRATIONS);
    expect(up({ routineTextSize: 'large' })).toMatchObject({ routineTextSize: 'large' });
    expect(up({ routineTextSize: 'small' })).toMatchObject({ routineTextSize: 'small' });
  });
});
