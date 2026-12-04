import { describe, expect, it } from 'vitest';
import { createCompletion, createRoutine, localDate, type Card } from '@domain/model';
import { testCtx } from '../test/db';
import { testStore } from '../test/store';
import { todayView } from './selectors';

async function ready() {
  const setup = await testStore({ firstRunDone: true });
  await setup.store.getState().load();
  return setup;
}

/** A daily card being written, saved as a draft (as the editor does). */
async function draftCard(
  store: Awaited<ReturnType<typeof ready>>['store'],
  title: string,
): Promise<Card> {
  const card = { ...store.getState().newDraft('daily'), title };
  await store.getState().saveDraft(card);
  return card;
}

function cardIn(store: Awaited<ReturnType<typeof ready>>['store'], id: string): Card {
  const card = store.getState().cards.find((c) => c.id === id);
  if (!card) throw new Error(`No card ${id}`);
  return card;
}

describe('routines in the store', () => {
  it('loads the routines with everything else', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await repos.routines.save(createRoutine({ name: 'Morning' }, testCtx()));
    await store.getState().load();
    expect(store.getState().routines.map((r) => r.name)).toEqual(['Morning']);
  });

  it('files a daily card in a new routine, then another in the same routine', async () => {
    const { store, repos } = await ready();
    const stretch = await draftCard(store, 'Stretch');
    const first = await store.getState().fileDraftInRoutine(stretch, { newName: 'Morning' });
    expect(first.ok).toBe(true);
    const [morning] = store.getState().routines;
    expect(morning).toMatchObject({ name: 'Morning', cardIds: [stretch.id] });

    const water = await draftCard(store, 'Drink water');
    await store.getState().fileDraftInRoutine(water, { routineId: morning?.id ?? '' });

    const stored = await repos.routines.list();
    expect(stored.map((r) => r.cardIds)).toEqual([[stretch.id, water.id]]);
    expect(store.getState().routines).toEqual(stored);
    const cards = store.getState().cards.filter((c) => c.title !== '');
    expect(cards.map((c) => [c.title, c.status, c.routineId])).toEqual([
      ['Stretch', 'active', morning?.id],
      ['Drink water', 'active', morning?.id],
    ]);
    expect((await repos.cards.get(water.id))?.routineId).toBe(morning?.id);
  });

  it('saves nothing when the card has no title', async () => {
    const { store, repos } = await ready();
    const card = await draftCard(store, '');
    const result = await store.getState().fileDraftInRoutine(card, { newName: 'Morning' });
    expect(result).toMatchObject({ ok: false, problems: [{ code: 'titleRequired' }] });
    expect(await repos.routines.list()).toEqual([]);
    expect((await repos.cards.get(card.id))?.status).toBe('draft');
  });

  it('moves a finished card between routines with the pencil, and takes it out', async () => {
    const { store, repos } = await ready();
    const a = await draftCard(store, 'Stretch');
    const b = await draftCard(store, 'Read');
    await store.getState().fileDraftInRoutine(a, { newName: 'Morning' });
    await store.getState().fileDraftInRoutine(b, { newName: 'Evening' });
    const [morning, evening] = store.getState().routines;
    const stored = () => cardIn(store, a.id);

    const moved = await store
      .getState()
      .saveEdits({ ...stored(), title: 'Stretch well' }, { routineId: evening?.id ?? '' });
    expect(moved.ok).toBe(true);
    // Morning lost its only card, so it is gone.
    expect((await repos.routines.list()).map((r) => [r.name, r.cardIds])).toEqual([
      ['Evening', [b.id, a.id]],
    ]);
    expect(store.getState().routines.map((r) => r.id)).toEqual([evening?.id]);
    expect(stored()).toMatchObject({ title: 'Stretch well', routineId: evening?.id });
    expect(morning).toBeDefined();

    await store.getState().saveEdits(stored(), null);
    expect(stored().routineId).toBeNull();
    expect((await repos.routines.list()).map((r) => r.cardIds)).toEqual([[b.id]]);
  });

  it('keeps the card in its routine when saving other edits', async () => {
    const { store } = await ready();
    const a = await draftCard(store, 'Stretch');
    await store.getState().fileDraftInRoutine(a, { newName: 'Morning' });
    const card = cardIn(store, a.id);
    await store.getState().saveEdits({ ...card, title: 'Stretch more' });
    expect(store.getState().routines[0]?.cardIds).toEqual([a.id]);
    expect(store.getState().cards.find((c) => c.id === a.id)?.routineId).toBe(card.routineId);
  });

  it('takes a card out of its routine when it stops being daily', async () => {
    const { store, repos } = await ready();
    const a = await draftCard(store, 'Stretch');
    const b = await draftCard(store, 'Floss');
    await store.getState().fileDraftInRoutine(a, { newName: 'Morning' });
    await store.getState().fileDraftInRoutine(b, { newName: 'Morning' });
    const card = cardIn(store, a.id);
    const today = store.getState().today;
    await store.getState().saveEdits({
      ...card,
      categoryId: 'recurring',
      recurrence: {
        freq: 'weekly',
        interval: 1,
        byWeekday: [1],
        start: today,
        end: { type: 'never' },
      },
    });
    expect((await repos.cards.get(a.id))?.routineId).toBeNull();
    expect(store.getState().routines[0]?.cardIds).toEqual([b.id]);
  });

  it('takes a deleted card out of its routine, and Undo puts it back in its place', async () => {
    const { store, repos } = await ready();
    const [a, b, c] = [
      await draftCard(store, 'Stretch'),
      await draftCard(store, 'Floss'),
      await draftCard(store, 'Journal'),
    ];
    for (const card of [a, b, c]) {
      await store.getState().fileDraftInRoutine(card, { newName: 'Morning' });
    }
    await repos.completions.save(
      createCompletion(
        { cardId: b.id, date: localDate(store.getState().today), outcome: 'completed' },
        testCtx(),
      ),
    );
    const deleted = await store.getState().deleteCard(b.id);
    expect(deleted?.routine?.cardIds).toEqual([a.id, b.id, c.id]);
    expect(store.getState().routines[0]?.cardIds).toEqual([a.id, c.id]);
    expect((await repos.routines.list())[0]?.cardIds).toEqual([a.id, c.id]);

    if (!deleted) throw new Error('not deleted');
    await store.getState().restoreCard(deleted);
    expect(store.getState().routines[0]?.cardIds).toEqual([a.id, b.id, c.id]);
    expect((await repos.routines.list())[0]?.cardIds).toEqual([a.id, b.id, c.id]);
    expect((await repos.cards.get(b.id))?.routineId).toBe(deleted.routine?.id);
    expect(await repos.completions.forCard(b.id)).toHaveLength(1);
  });

  it('removes a routine when its last card is deleted, and Undo brings it back', async () => {
    const { store, repos } = await ready();
    const a = await draftCard(store, 'Stretch');
    await store.getState().fileDraftInRoutine(a, { newName: 'Morning' });
    const deleted = await store.getState().deleteCard(a.id);
    expect(store.getState().routines).toEqual([]);
    expect(await repos.routines.list()).toEqual([]);

    if (!deleted) throw new Error('not deleted');
    await store.getState().restoreCard(deleted);
    expect((await repos.routines.list()).map((r) => [r.name, r.cardIds])).toEqual([
      ['Morning', [a.id]],
    ]);
    expect(store.getState().routines.map((r) => r.name)).toEqual(['Morning']);
  });

  it('restores a card that was in no routine without a routine', async () => {
    const { store, repos } = await ready();
    const a = await draftCard(store, 'Stretch');
    await store.getState().fileDraft(a);
    const deleted = await store.getState().deleteCard(a.id);
    if (!deleted) throw new Error('not deleted');
    expect(deleted.routine).toBeUndefined();
    await store.getState().restoreCard(deleted);
    expect((await repos.cards.get(a.id))?.routineId).toBeNull();
  });
});

describe('routine cards on the Today table (part 5.2a)', () => {
  async function morning() {
    const setup = await ready();
    const { store } = setup;
    const cards = [
      await draftCard(store, 'Make bed'),
      await draftCard(store, 'Stretch'),
      await draftCard(store, 'Vitamins'),
    ];
    for (const card of cards) {
      await store.getState().fileDraftInRoutine(card, { newName: 'Morning' });
    }
    return { ...setup, ids: cards.map((c) => c.id) };
  }

  const view = (store: Awaited<ReturnType<typeof ready>>['store']) => {
    const s = store.getState();
    return todayView(
      s.settings,
      s.categories,
      s.cards,
      s.todayRecords,
      s.table,
      s.today,
      s.routines,
    );
  };

  it('completes every item in turn, leaving one gap for the routine; Undo reverses all', async () => {
    const { store, repos, ids } = await morning();
    const outcomes = await store.getState().completeAllOnTable(ids);
    expect(outcomes).toHaveLength(3);
    expect(store.getState().table.done).toEqual(ids);
    expect(view(store).entries).toMatchObject([{ kind: 'routine', items: [], gap: true }]);
    expect(view(store).hasGaps).toBe(true);
    expect(await repos.completions.onDate(store.getState().today)).toHaveLength(3);

    await store.getState().undoAllOnTable(outcomes);
    expect(store.getState().table.done).toEqual([]);
    expect(await repos.completions.onDate(store.getState().today)).toHaveLength(0);
    expect(view(store).entries).toMatchObject([{ kind: 'routine', gap: false }]);
  });

  it('skips the rest; the routine leaves no gap', async () => {
    const { store, ids } = await morning();
    await store.getState().completeOnTable(ids[0] ?? '');
    const outcomes = await store.getState().skipAllOnTable(ids.slice(1));
    expect(outcomes.map((o) => o.completed)).toEqual([false, false]);
    expect(store.getState().table.skipped).toEqual(ids.slice(1));
    // One done item left a gap, so the routine still holds its slot.
    expect(view(store).entries).toMatchObject([{ kind: 'routine', items: [], gap: true }]);
  });

  it('a ticked item leaves no gap while the routine has items to do', async () => {
    const { store, ids } = await morning();
    await store.getState().completeOnTable(ids[1] ?? '');
    const [entry] = view(store).entries;
    expect(entry?.kind === 'routine' && entry.items.map((c) => c.title)).toEqual([
      'Make bed',
      'Vitamins',
    ]);
    expect(view(store).hasGaps).toBe(false);
  });

  it('ignores cards no longer on the table', async () => {
    const { store } = await morning();
    expect(await store.getState().completeAllOnTable(['nope'])).toEqual([]);
    expect(await store.getState().skipAllOnTable(['nope'])).toEqual([]);
  });
});

describe('managing a routine (part 5.2b)', () => {
  async function morning() {
    const setup = await ready();
    const { store } = setup;
    const cards = [await draftCard(store, 'Make bed'), await draftCard(store, 'Stretch')];
    for (const card of cards) {
      await store.getState().fileDraftInRoutine(card, { newName: 'Morning' });
    }
    const routine = store.getState().routines[0];
    if (!routine) throw new Error('no routine');
    return { ...setup, ids: cards.map((c) => c.id), routine };
  }

  it('renames, refusing a blank name or another routine’s name', async () => {
    const { store, repos, routine } = await morning();
    const evening = await draftCard(store, 'Read');
    await store.getState().fileDraftInRoutine(evening, { newName: 'Evening' });

    expect(await store.getState().renameRoutine(routine.id, ' ')).toMatchObject({
      ok: false,
      problem: 'routineNameRequired',
    });
    expect(await store.getState().renameRoutine(routine.id, 'EVENING')).toMatchObject({
      ok: false,
      problem: 'routineNameTaken',
    });
    expect(await store.getState().renameRoutine(routine.id, 'Early')).toMatchObject({ ok: true });
    expect((await repos.routines.get(routine.id))?.name).toBe('Early');
    expect(store.getState().routines.find((r) => r.id === routine.id)?.name).toBe('Early');
    expect(await store.getState().renameRoutine('gone', 'X')).toBeNull();
  });

  it('moves an item to a new place', async () => {
    const { store, repos, ids, routine } = await morning();
    await store.getState().moveRoutineItem(routine.id, ids[1] ?? '', 0);
    expect((await repos.routines.get(routine.id))?.cardIds).toEqual([ids[1], ids[0]]);
    await store.getState().moveRoutineItem('gone', ids[0] ?? '', 0);
    await store.getState().moveRoutineItem(routine.id, ids[1] ?? '', 0);
    expect(store.getState().routines[0]?.cardIds).toEqual([ids[1], ids[0]]);
  });

  it('adds a new daily card at the end with + Add item', async () => {
    const { store, repos, ids, routine } = await morning();
    const result = await store.getState().addToRoutine(routine.id, 'Vitamins');
    if (!result.ok) throw new Error('not added');
    expect(result.card).toMatchObject({
      title: 'Vitamins',
      categoryId: 'daily',
      status: 'active',
      routineId: routine.id,
    });
    expect((await repos.routines.get(routine.id))?.cardIds).toEqual([...ids, result.card.id]);
    expect(await repos.cards.get(result.card.id)).toMatchObject({ title: 'Vitamins' });
    expect(await store.getState().addToRoutine(routine.id, ' ')).toMatchObject({ ok: false });
    await expect(store.getState().addToRoutine('gone', 'X')).rejects.toThrow(/gone/);
  });

  it('takes an item out; Undo puts it back', async () => {
    const { store, repos, ids, routine } = await morning();
    const before = await store.getState().removeFromRoutine(ids[0] ?? '');
    expect(before).toEqual(routine);
    expect((await repos.cards.get(ids[0] ?? ''))?.routineId).toBeNull();
    expect(store.getState().routines[0]?.cardIds).toEqual([ids[1]]);

    if (!before) throw new Error('nothing taken out');
    await store.getState().saveRoutine(before);
    expect((await repos.cards.get(ids[0] ?? ''))?.routineId).toBe(routine.id);
    expect(store.getState().cards.find((c) => c.id === ids[0])?.routineId).toBe(routine.id);
    expect(store.getState().routines[0]?.cardIds).toEqual(ids);
    expect(await store.getState().removeFromRoutine('nope')).toBeNull();
  });

  it('deletes a routine but keeps its cards; Undo brings it back', async () => {
    const { store, repos, ids, routine } = await morning();
    const deleted = await store.getState().deleteRoutine(routine.id);
    expect(deleted).toEqual(routine);
    expect(store.getState().routines).toEqual([]);
    expect(await repos.routines.list()).toEqual([]);
    const cards = store.getState().cards.filter((c) => ids.includes(c.id));
    expect(cards.map((c) => [c.status, c.routineId])).toEqual([
      ['active', null],
      ['active', null],
    ]);

    if (!deleted) throw new Error('not deleted');
    await store.getState().saveRoutine(deleted);
    expect(store.getState().routines).toEqual([routine]);
    expect((await repos.cards.get(ids[1] ?? ''))?.routineId).toBe(routine.id);
    expect(await store.getState().deleteRoutine('gone')).toBeNull();
  });
});
