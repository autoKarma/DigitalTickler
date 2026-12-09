/** Starter packs through the store (part 11.5, D-187), against a real schema in memory. */
import { describe, expect, it } from 'vitest';
import { defaultChoices, starterPack } from '@domain/packs';
import { testStore } from '../test/store';
import { todayView } from './selectors';

const NONE = { routineNames: [], zoneNames: [] };

async function start() {
  const env = await testStore({ firstRunDone: true });
  await env.store.getState().load();
  return { ...env, state: () => env.store.getState() };
}

describe('starter packs in the store', () => {
  it('adds a routine pack: its cards and routine are saved, and lie in the Morning area', async () => {
    const { state, repos } = await start();
    const added = await state().addStarterPack(
      'morning',
      defaultChoices(starterPack('morning'), NONE),
    );
    expect(added?.cards).toHaveLength(5);
    expect(await repos.cards.list()).toHaveLength(5);
    const [routine] = await repos.routines.list();
    expect(routine).toMatchObject({ name: 'Up and dressed', dayPart: 'morning' });
    expect(state().routines).toHaveLength(1);
    const s = state();
    const view = todayView(
      s.settings,
      s.categories,
      s.cards,
      s.todayRecords,
      s.table,
      s.today,
      s.routines,
    );
    expect(view.entries.map((e) => e.kind)).toEqual(['routine']);
  });

  it('adds room lists as zones and the week plan as weekly cards, and Undo takes them away', async () => {
    const { state, repos } = await start();
    const rooms = await state().addStarterPack('rooms', defaultChoices(starterPack('rooms'), NONE));
    const week = await state().addStarterPack('week', defaultChoices(starterPack('week'), NONE));
    expect((await repos.zones.list()).map((z) => z.name).sort()).toEqual([
      'Bathroom',
      'Bedroom',
      'Kitchen',
      'Living room',
    ]);
    expect(state().zones).toHaveLength(4);
    expect(state().cards.map((c) => c.title)).toContain('Grocery shopping');

    if (!rooms || !week) throw new Error('nothing added');
    await state().undoStarterPack(week);
    expect(await repos.cards.list()).toEqual([]);
    expect(state().cards).toEqual([]);
    await state().undoStarterPack(rooms);
    expect(await repos.zones.list()).toEqual([]);
    expect(state().zones).toEqual([]);
  });

  it('Undo of a routine pack takes away the routine and its cards', async () => {
    const { state, repos } = await start();
    const added = await state().addStarterPack(
      'evening',
      defaultChoices(starterPack('evening'), NONE),
    );
    if (!added) throw new Error('nothing added');
    await state().undoStarterPack(added);
    expect(await repos.routines.list()).toEqual([]);
    expect(await repos.cards.list()).toEqual([]);
    expect(state().routines).toEqual([]);
  });

  it('adds nothing when nothing is picked', async () => {
    const { state, repos } = await start();
    const choices = { ...defaultChoices(starterPack('morning'), NONE), picked: new Set<string>() };
    expect(await state().addStarterPack('morning', choices)).toBeNull();
    expect(await repos.cards.list()).toEqual([]);
  });
});
