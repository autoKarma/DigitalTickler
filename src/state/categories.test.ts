/**
 * Card types in Settings (part 7.3b): adding, editing and deleting them through the store,
 * against a real schema in memory.
 */
import { describe, expect, it } from 'vitest';
import { createCard, createCustomCategory } from '@domain/model';
import { testStore } from '../test/store';

async function start() {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  await store.getState().load();
  return { store, repos, ctx, state: () => store.getState() };
}

describe('card types in the store (part 7.3b)', () => {
  it('adds a type of the user’s own and saves it', async () => {
    const { state, repos } = await start();
    const result = await state().addCategory({
      name: 'Chores',
      kind: 'recurring',
      color: '#cfe8d5',
      defaultFrequency: 'weekly',
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(state().categories.at(-1)).toEqual(result.category);
    expect(await repos.categories.get(result.category.id)).toEqual(result.category);
  });

  it('refuses a taken name and saves nothing', async () => {
    const { state, repos } = await start();
    const result = await state().addCategory({ name: 'daily', kind: 'daily', color: '#cfe8d5' });
    expect(result).toEqual({ ok: false, problem: 'nameTaken' });
    expect(await repos.categories.list()).toHaveLength(5);
  });

  it('changes a built-in type’s color and saves it (D-152)', async () => {
    const { state, repos } = await start();
    const result = await state().editCategory('daily', { color: '#ffd8b0' });
    expect(result.ok).toBe(true);
    expect(state().categories.find((c) => c.id === 'daily')?.color).toBe('#ffd8b0');
    expect((await repos.categories.get('daily'))?.color).toBe('#ffd8b0');
    expect(await state().editCategory('daily', { name: 'Every day' })).toEqual({
      ok: false,
      problem: 'builtInName',
    });
    expect(await state().editCategory('nope', { color: null })).toMatchObject({ ok: false });
  });

  it('deletes a type, moving its cards, and Undo brings both back (D-154)', async () => {
    const { store, repos, ctx } = await testStore({ firstRunDone: true });
    const state = () => store.getState();
    const errands = createCustomCategory(
      { name: 'Errands', kind: 'oneTime', color: '#ffd8b0', order: 5 },
      ctx,
    );
    const card = createCard(
      { categoryId: errands.id, title: 'Post office', status: 'active', tabId: 'someday' },
      ctx,
    );
    await repos.categories.save(errands);
    await repos.cards.save(card);
    await state().load();

    const deletion = await state().deleteCategory(errands.id, 'oneTime');
    expect(deletion).toMatchObject({ category: errands, to: { id: 'oneTime' }, cards: [card] });
    expect(state().categories.some((c) => c.id === errands.id)).toBe(false);
    expect(state().cards.find((c) => c.id === card.id)?.categoryId).toBe('oneTime');
    expect((await repos.cards.get(card.id))?.categoryId).toBe('oneTime');

    if (!deletion) throw new Error('not deleted');
    await state().undoDeleteCategory(deletion);
    expect(state().categories.at(-1)).toEqual(errands);
    expect(state().cards.find((c) => c.id === card.id)).toEqual(card);
    expect(await repos.cards.get(card.id)).toEqual(card);
  });

  it('will not delete a built-in type or move cards to a type that works differently', async () => {
    const { state } = await start();
    expect(await state().deleteCategory('daily', 'oneTime')).toBeNull();
    const added = await state().addCategory({ name: 'Errands', kind: 'oneTime', color: '#ffd8b0' });
    if (!added.ok) throw new Error('not added');
    expect(await state().deleteCategory(added.category.id, 'daily')).toBeNull();
    expect(state().categories.some((c) => c.id === added.category.id)).toBe(true);
  });
});
