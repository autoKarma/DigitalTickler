import { describe, expect, it } from 'vitest';
import { checklistItem, type Card, type ChecklistItem } from '@domain/model';
import { testStore } from '../test/store';

/** The value, or a failed test when it is missing. */
function must<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing');
  return value;
}

const lines = (card: Card | undefined) =>
  (card?.details ?? []).filter((b): b is ChecklistItem => b.type === 'checklist');

async function setup() {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  await store.getState().load();
  const draft: Card = {
    ...store.getState().newDraft('project'),
    title: 'Kitchen remodel',
    details: [checklistItem('Pick tiles', ctx), checklistItem('Call plumber', ctx)],
  };
  return { store, repos, ctx, draft };
}

describe('project subtasks in the store (D-117)', () => {
  it('makes draft subtask cards while the project is written, and files them with it', async () => {
    const { store, repos, draft } = await setup();
    await store.getState().saveDraft(draft);
    expect((await repos.cards.inProject(draft.id)).map((c) => [c.title, c.status])).toEqual([
      ['Kitchen remodel: Pick tiles', 'draft'],
      ['Kitchen remodel: Call plumber', 'draft'],
    ]);
    // An autosave of the editor's copy (still without links) makes no extra cards.
    await store.getState().saveDraft({ ...draft, title: 'Kitchen' });
    expect(await repos.cards.inProject(draft.id)).toHaveLength(2);

    const result = await store.getState().fileDraft(draft);
    expect(result.ok).toBe(true);
    const subtasks = await repos.cards.inProject(draft.id);
    expect(subtasks.map((c) => [c.title, c.status, c.tabId])).toEqual([
      ['Kitchen remodel: Pick tiles', 'active', null],
      ['Kitchen remodel: Call plumber', 'active', null],
    ]);
    const project = await repos.cards.get(draft.id);
    expect(lines(project).map((l) => l.subtaskCardId)).toEqual(subtasks.map((c) => c.id));
    if (result.ok)
      expect(lines(result.card).map((l) => l.subtaskCardId)).toEqual(subtasks.map((c) => c.id));
    expect(store.getState().cards.filter((c) => c.projectId === draft.id)).toHaveLength(2);
  });

  it('renames, ticks and removes subtask cards when the project is saved', async () => {
    const { store, repos, draft } = await setup();
    const filed = await store.getState().fileDraft(draft);
    if (!filed.ok) throw new Error('not filed');
    const [tiles, plumber] = lines(filed.card);
    const edited: Card = {
      ...filed.card,
      title: 'Bathroom',
      details: [{ ...must(tiles), checked: true }],
    };
    await store.getState().saveEdits(edited);
    const subtasks = await repos.cards.inProject(draft.id);
    expect(subtasks.map((c) => [c.title, c.status])).toEqual([['Bathroom: Pick tiles', 'done']]);
    expect(await repos.cards.get(plumber?.subtaskCardId ?? '')).toBeUndefined();
    expect(store.getState().cards.some((c) => c.id === plumber?.subtaskCardId)).toBe(false);
  });

  it('ticks the line when a scheduled subtask card is done on Today, and Undo unticks it', async () => {
    const { store, repos, draft } = await setup();
    const filed = await store.getState().fileDraft(draft);
    if (!filed.ok) throw new Error('not filed');
    const tilesId = lines(filed.card)[0]?.subtaskCardId ?? '';
    const tiles = must(store.getState().cards.find((c) => c.id === tilesId));
    // Scheduled for today from its own editor.
    await store.getState().saveEdits({ ...tiles, dueDate: store.getState().today });
    const outcome = await store.getState().completeOnTable(tilesId);
    expect(outcome?.after.status).toBe('done');
    expect(lines(await repos.cards.get(draft.id)).map((l) => l.checked)).toEqual([true, false]);
    expect(
      lines(store.getState().cards.find((c) => c.id === draft.id)).map((l) => l.checked),
    ).toEqual([true, false]);
    if (outcome) await store.getState().undoOnTable(outcome);
    expect(lines(await repos.cards.get(draft.id)).map((l) => l.checked)).toEqual([false, false]);
  });

  it('renames the line when a subtask card is renamed in its own editor', async () => {
    const { store, repos, draft } = await setup();
    const filed = await store.getState().fileDraft(draft);
    if (!filed.ok) throw new Error('not filed');
    const tilesId = lines(filed.card)[0]?.subtaskCardId;
    const tiles = must(store.getState().cards.find((c) => c.id === tilesId));
    await store.getState().saveEdits({ ...tiles, title: 'Kitchen remodel: Choose tiles' });
    expect(lines(await repos.cards.get(draft.id)).map((l) => l.text)).toEqual([
      'Choose tiles',
      'Call plumber',
    ]);
  });

  it('deletes a project with its subtask cards, and Undo brings them all back', async () => {
    const { store, repos, draft } = await setup();
    await store.getState().fileDraft(draft);
    const deleted = await store.getState().deleteCard(draft.id);
    expect(deleted?.subtasks).toHaveLength(2);
    expect(await repos.cards.list()).toEqual([]);
    expect(store.getState().cards).toEqual([]);
    if (deleted) await store.getState().restoreCard(deleted);
    expect(await repos.cards.inProject(draft.id)).toHaveLength(2);
    expect(store.getState().cards).toHaveLength(3);
  });

  it('deleting a subtask card removes its line, and Undo puts the line back', async () => {
    const { store, repos, draft } = await setup();
    const filed = await store.getState().fileDraft(draft);
    if (!filed.ok) throw new Error('not filed');
    const tilesId = lines(filed.card)[0]?.subtaskCardId ?? '';
    const deleted = await store.getState().deleteCard(tilesId);
    expect(lines(await repos.cards.get(draft.id)).map((l) => l.text)).toEqual(['Call plumber']);
    if (deleted) await store.getState().restoreCard(deleted);
    expect(lines(await repos.cards.get(draft.id)).map((l) => l.text)).toEqual([
      'Pick tiles',
      'Call plumber',
    ]);
    expect(await repos.cards.get(tilesId)).toBeDefined();
  });

  it('removes the subtask cards when a project becomes another type', async () => {
    const { store, repos, draft } = await setup();
    const filed = await store.getState().fileDraft(draft);
    if (!filed.ok) throw new Error('not filed');
    await store.getState().saveEdits({ ...filed.card, categoryId: 'idea' });
    expect(await repos.cards.inProject(draft.id)).toEqual([]);
    expect(lines(await repos.cards.get(draft.id)).map((l) => l.subtaskCardId)).toEqual([
      null,
      null,
    ]);
  });

  it('ticks a line from the project card, and its card follows; unticking re-opens it', async () => {
    const { store, repos, draft } = await setup();
    const filed = await store.getState().fileDraft(draft);
    if (!filed.ok) throw new Error('not filed');
    const line = must(lines(filed.card)[0]);
    await store.getState().tickSubtask(draft.id, line.id, true);
    expect(lines(await repos.cards.get(draft.id)).map((l) => l.checked)).toEqual([true, false]);
    expect((await repos.cards.get(line.subtaskCardId ?? ''))?.status).toBe('done');
    expect(store.getState().cards.find((c) => c.id === line.subtaskCardId)?.status).toBe('done');
    await store.getState().tickSubtask(draft.id, line.id, false);
    expect((await repos.cards.get(line.subtaskCardId ?? ''))?.status).toBe('active');
    // Nothing happens for a card or line that isn't there.
    await store.getState().tickSubtask('gone', line.id, true);
    await store.getState().tickSubtask(draft.id, 'gone', true);
    expect(lines(await repos.cards.get(draft.id)).map((l) => l.checked)).toEqual([false, false]);
  });
});

describe('scheduling a subtask (6.3a)', () => {
  it('files the subtask card in a folder, and Undo puts it back with the project', async () => {
    const { store, repos, draft } = await setup();
    const filed = await store.getState().fileDraft(draft);
    if (!filed.ok) throw new Error('not filed');
    const plumberId = lines(filed.card)[1]?.subtaskCardId ?? '';

    const change = must(await store.getState().scheduleSubtask(plumberId, { tabId: 'sat' }));
    expect(change.before.dueDate).toBeNull();
    expect(change.after).toMatchObject({ dueDate: '2026-12-05', status: 'active' });
    expect((await repos.cards.get(plumberId))?.dueDate).toBe('2026-12-05');
    expect(store.getState().cards.find((c) => c.id === plumberId)?.dueDate).toBe('2026-12-05');

    await store.getState().undoScheduleSubtask(change);
    expect((await repos.cards.get(plumberId))?.dueDate).toBeNull();
    expect(store.getState().cards.find((c) => c.id === plumberId)?.dueDate).toBeNull();
  });

  it('sends a scheduled subtask back to the project', async () => {
    const { store, repos, draft } = await setup();
    const filed = await store.getState().fileDraft(draft);
    if (!filed.ok) throw new Error('not filed');
    const tilesId = lines(filed.card)[0]?.subtaskCardId ?? '';
    await store.getState().scheduleSubtask(tilesId, { tabId: 'someday' });
    expect((await repos.cards.get(tilesId))?.tabId).toBe('someday');
    const back = await store.getState().scheduleSubtask(tilesId, 'project');
    expect(back?.after).toMatchObject({ tabId: null, dueDate: null });
    expect((await repos.cards.get(tilesId))?.tabId).toBeNull();
  });

  it('ignores a card that is not a subtask, or is gone', async () => {
    const { store, repos, draft } = await setup();
    const filed = await store.getState().fileDraft(draft);
    if (!filed.ok) throw new Error('not filed');
    expect(await store.getState().scheduleSubtask(draft.id, { tabId: 'sat' })).toBeNull();
    expect(await store.getState().scheduleSubtask('nope', { tabId: 'sat' })).toBeNull();
    expect((await repos.cards.get(draft.id))?.tabId).toBe('someday');
  });
});
