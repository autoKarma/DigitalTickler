import { describe, expect, it } from 'vitest';
import { folderCards, todayCards } from '@domain/advance';
import { createCard, createCompletion, localDate, type Card } from '@domain/model';
import { testStore } from '../test/store';

// Thursday, Dec 3 2026 (testStore's clock). Weeks start on Sunday by default.
async function setup(cards: Partial<Card>[], now?: string) {
  const { store, repos, ctx } = await testStore({ firstRunDone: true, mode: 'broad' }, now);
  const saved = cards.map((c, i) => ({
    ...createCard(
      {
        categoryId: 'recurring',
        title: `Card ${String(i)}`,
        status: 'active',
        tabId: 'weekly',
        filedOn: localDate('2026-11-01'),
        ...c,
      },
      ctx,
    ),
    id: `c${String(i)}`,
  }));
  await repos.cards.saveMany(saved);
  return { store, repos, ctx, saved };
}

const done = (cardId: string, date: string, ctx: Parameters<typeof createCompletion>[1]) =>
  createCompletion({ cardId, date: localDate(date), outcome: 'completed' }, ctx);

describe('Weekly and Monthly cards in the store (D-173)', () => {
  it('pulls a card from its folder to Today, and done, it goes back to the bottom of its folder', async () => {
    const { store, repos, saved } = await setup([{}, {}]);
    await store.getState().load();
    const [first] = saved;
    if (!first) throw new Error('no card');

    await store.getState().moveInBox(first.id, { tabId: 'daily' });
    expect((await repos.cards.get(first.id))?.dueDate).toBe('2026-12-03');
    const state = () => store.getState();
    const onToday = () =>
      todayCards({ ...state(), records: state().todayRecords }).map((c) => c.id);
    expect(onToday()).toEqual([first.id]);

    await state().completeOnTable(first.id);
    expect(await repos.cards.get(first.id)).toMatchObject({ tabId: 'weekly', dueDate: null });
    expect(onToday()).toEqual([]);
    const folder = folderCards(
      { ...state(), records: [...state().periodRecords, ...state().todayRecords] },
      'weekly',
    );
    expect(folder.map((c) => c.id)).toEqual(['c1', 'c0']);
  });

  it('moves a card between Weekly and Monthly from a folder', async () => {
    const { store, repos } = await setup([{}]);
    await store.getState().load();
    await store.getState().moveInBox('c0', { tabId: 'monthly' });
    expect(await repos.cards.get('c0')).toMatchObject({ tabId: 'monthly', dueDate: null });
  });

  it('loads the records since the start of the week or month, before today', async () => {
    const { store, repos, ctx } = await setup([{}]);
    await repos.completions.saveMany([
      done('c0', '2026-11-30', ctx), // Monday: this week, last month
      done('c0', '2026-11-28', ctx), // last week
      done('c0', '2026-12-03', ctx), // today
    ]);
    await store.getState().load();
    expect(store.getState().periodRecords.map((r) => r.date)).toEqual(['2026-11-30']);
    expect(store.getState().todayRecords.map((r) => r.date)).toEqual(['2026-12-03']);
  });

  it('on the 1st of a month that starts a week, there are no earlier records to load', async () => {
    // Sunday 1 August 2027.
    const { store, repos, ctx } = await setup([{}], '2027-08-01T12:00:00');
    await repos.completions.save(done('c0', '2027-07-31', ctx));
    await store.getState().load();
    expect(store.getState().periodRecords).toEqual([]);
  });

  it('reloads them when the week start changes', async () => {
    const { store, repos, ctx } = await setup([{}], '2027-01-01T12:00:00');
    // Friday Jan 1 2027: a Sunday week starts Dec 27, a Saturday week on Dec 26.
    await repos.completions.saveMany([
      done('c0', '2026-12-26', ctx),
      done('c0', '2026-12-28', ctx),
    ]);
    await store.getState().load();
    expect(store.getState().periodRecords.map((r) => r.date)).toEqual(['2026-12-28']);
    await store.getState().updateSettings({ weekStartsOn: 6 });
    expect(
      store
        .getState()
        .periodRecords.map((r) => r.date)
        .sort(),
    ).toEqual(['2026-12-26', '2026-12-28']);
  });

  it('a pulled card left undone goes back behind its tab the next day, with no skip', async () => {
    const { store, repos } = await setup([{ dueDate: localDate('2026-12-02') }]);
    await repos.meta.setLastOpened(localDate('2026-12-02'));
    await store.getState().load();
    expect(await repos.cards.get('c0')).toMatchObject({ tabId: 'weekly', dueDate: null });
    expect(await repos.completions.forCard('c0')).toEqual([]);
  });
});
