import { describe, expect, it } from 'vitest';
import { fixedClock } from '@domain/clock';
import { createCard, sequentialIds } from '@domain/model';
import { editZoneTask, renameZone } from '@domain/zones';
import { testStore } from '../test/store';
import { createAppStore } from './appStore';

async function setup() {
  const t = await testStore({ firstRunDone: true });
  await t.store.getState().load();
  return t;
}

const clock = { now: () => new Date('2026-12-03T12:00:00') };

describe('zones in the store (part 8.2, D-163)', () => {
  it('creates a zone and saves it', async () => {
    const { store, repos } = await setup();
    const { zone, saved } = store.getState().createZone('Kitchen');
    // There at once, before it is written.
    expect(store.getState().zones.map((z) => z.name)).toEqual(['Kitchen']);
    await saved;
    expect((await repos.zones.get(zone.id))?.name).toBe('Kitchen');
  });

  it('saves a quick run of edits in order, ending with the latest', async () => {
    const { store, repos } = await setup();
    const { id } = store.getState().createZone('Kitchen').zone;
    const { updateZone } = store.getState();
    const writes = ['K', 'Ki', 'Kit', 'Kitchen and pantry'].map((name) =>
      updateZone(id, (z) => renameZone(z, name, { clock })),
    );
    expect(store.getState().zones[0]?.name).toBe('Kitchen and pantry');
    await Promise.all(writes);
    expect((await repos.zones.get(id))?.name).toBe('Kitchen and pantry');
  });

  it('shows a blank name at once but keeps the last good one saved', async () => {
    const { store, repos } = await setup();
    const { id } = store.getState().createZone('Kitchen').zone;
    await store.getState().updateZone(id, (z) => renameZone(z, '  ', { clock }));
    expect(store.getState().zones[0]?.name).toBe('  ');
    expect((await repos.zones.get(id))?.name).toBe('Kitchen');
  });

  it('turns a typed line into a weekly task and saves it', async () => {
    const { store, repos } = await setup();
    const { id } = store.getState().createZone('Kitchen').zone;
    const added = store.getState().addTaskToZone(id, 'M');
    expect(added).not.toBeNull();
    await store
      .getState()
      .updateZone(id, (z) => editZoneTask(z, added?.id ?? '', { title: 'Mop' }, { clock }));
    expect((await repos.zones.get(id))?.tasks).toEqual([
      { id: added?.id, title: 'Mop', frequency: 'weekly', cardId: null },
    ]);
    expect(store.getState().addTaskToZone('nope', 'x')).toBeNull();
  });

  async function zoneWithCard() {
    const t = await setup();
    const { store, repos, ctx } = t;
    const { zone, saved } = store.getState().createZone('Kitchen');
    await saved;
    const card = createCard(
      {
        categoryId: 'oneTime',
        title: 'Wipe counters',
        status: 'active',
        tabId: 'someday',
        zoneId: zone.id,
      },
      ctx,
    );
    await repos.cards.save(card);
    await repos.zones.save({
      ...zone,
      tasks: [
        { id: 'a', title: 'Wipe counters', frequency: 'daily', cardId: card.id },
        { id: 'b', title: 'Mop', frequency: 'weekly', cardId: null },
      ],
    });
    // Load again so the store has them.
    const fresh = await testStoreFrom(repos);
    return { ...t, store: fresh, zoneId: zone.id, cardId: card.id };
  }

  async function testStoreFrom(repos: Awaited<ReturnType<typeof testStore>>['repos']) {
    const store = createAppStore({
      clock: fixedClock('2026-12-03T12:00:00'),
      newId: sequentialIds('r'),
      connect: () => Promise.resolve(repos),
    });
    await store.getState().load();
    return store;
  }

  it('renames a task’s card to follow the task', async () => {
    const { store, repos, zoneId, cardId } = await zoneWithCard();
    await store
      .getState()
      .updateZone(zoneId, (z) => editZoneTask(z, 'a', { title: 'Wipe the counters ' }, { clock }));
    await store.getState().followZoneTask(zoneId, 'a');
    expect((await repos.cards.get(cardId))?.title).toBe('Wipe the counters');
    expect(store.getState().cards.find((c) => c.id === cardId)?.title).toBe('Wipe the counters');
  });

  it('removes a task, letting its card go; Undo puts both back', async () => {
    const { store, repos, zoneId, cardId } = await zoneWithCard();
    const removal = await store.getState().removeTaskFromZone(zoneId, 'a');
    expect((await repos.zones.get(zoneId))?.tasks.map((t) => t.id)).toEqual(['b']);
    expect((await repos.cards.get(cardId))?.zoneId).toBeNull();
    if (!removal) throw new Error('nothing removed');
    await store.getState().undoRemoveZoneTask(removal);
    expect((await repos.zones.get(zoneId))?.tasks.map((t) => t.id)).toEqual(['a', 'b']);
    expect((await repos.cards.get(cardId))?.zoneId).toBe(zoneId);
  });

  it('brings a removed task back without its card if the card was deleted meanwhile', async () => {
    const { store, repos, zoneId, cardId } = await zoneWithCard();
    const removal = await store.getState().removeTaskFromZone(zoneId, 'a');
    await repos.cards.delete(cardId);
    store.setState({ cards: store.getState().cards.filter((c) => c.id !== cardId) });
    if (!removal) throw new Error('nothing removed');
    await store.getState().undoRemoveZoneTask(removal);
    expect((await repos.zones.get(zoneId))?.tasks[0]).toMatchObject({ id: 'a', cardId: null });
  });

  it('deletes a zone, keeping its cards; Undo brings it back with them', async () => {
    const { store, repos, zoneId, cardId } = await zoneWithCard();
    const deletion = await store.getState().deleteZone(zoneId);
    expect(await repos.zones.get(zoneId)).toBeUndefined();
    expect(await repos.cards.get(cardId)).toMatchObject({ zoneId: null, status: 'active' });
    expect(store.getState().zones).toEqual([]);
    if (!deletion) throw new Error('nothing deleted');
    await store.getState().undoDeleteZone(deletion);
    expect((await repos.zones.get(zoneId))?.tasks).toHaveLength(2);
    expect((await repos.cards.get(cardId))?.zoneId).toBe(zoneId);
    expect(await store.getState().deleteZone('nope')).toBeNull();
  });
});
