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

describe('scheduling a subtask while the project is being written (6.3b, D-121)', () => {
  it('files the project in Someday behind the scenes, then schedules the subtask', async () => {
    const { store, repos, draft } = await setup();
    await store.getState().saveDraft(draft);
    const plumber = must(lines(draft)[1]);

    const result = await store.getState().scheduleWhileWriting(draft, plumber.id, { tabId: 'sat' });
    if (!result.ok) throw new Error('not scheduled');
    expect(result.project).toMatchObject({ status: 'active', tabId: 'someday' });
    expect(result.change?.after).toMatchObject({ dueDate: '2026-12-05', status: 'active' });
    expect(await repos.cards.get(draft.id)).toMatchObject({ status: 'active', tabId: 'someday' });
    const subtasks = await repos.cards.inProject(draft.id);
    expect(subtasks.map((c) => [c.title, c.status, c.dueDate])).toEqual([
      ['Kitchen remodel: Pick tiles', 'active', null],
      ['Kitchen remodel: Call plumber', 'active', '2026-12-05'],
    ]);
  });

  it('needs a title first, and changes nothing without one', async () => {
    const { store, repos, draft } = await setup();
    const untitled = { ...draft, title: '  ' };
    await store.getState().saveDraft(untitled);
    const result = await store
      .getState()
      .scheduleWhileWriting(untitled, must(lines(draft)[0]).id, { tabId: 'sat' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.problems.map((p) => p.code)).toContain('titleRequired');
    expect((await repos.cards.get(draft.id))?.status).toBe('draft');
  });

  it('keeps the project where it is once filed; File then puts it in its place', async () => {
    const { store, repos, ctx, draft } = await setup();
    const first = await store
      .getState()
      .scheduleWhileWriting(draft, must(lines(draft)[0]).id, { tabId: 'sat' });
    if (!first.ok) throw new Error('not scheduled');
    // A second line, typed afterwards, scheduled for today.
    const more = {
      ...first.project,
      details: [...first.project.details, checklistItem('Buy grout', ctx)],
    };
    const second = await store
      .getState()
      .scheduleWhileWriting(more, must(lines(more)[2]).id, { tabId: 'thu' });
    if (!second.ok) throw new Error('not scheduled');
    expect(second.change?.after.dueDate).toBe('2026-12-03');

    // An autosave that cleared the date keeps the project in Someday.
    await store.getState().saveDraft({ ...second.project, tabId: null, dueDate: null });
    expect((await repos.cards.get(draft.id))?.tabId).toBe('someday');

    const filed = await store.getState().fileDraftIn(second.project, 'spring');
    expect(filed.ok).toBe(true);
    expect(await repos.cards.get(draft.id)).toMatchObject({ tabId: 'spring', status: 'active' });
    expect((await repos.cards.inProject(draft.id)).map((c) => c.dueDate)).toEqual([
      '2026-12-05',
      null,
      '2026-12-03',
    ]);
  });

  it('discards the project with all its subtask cards, and Undo brings them back', async () => {
    const { store, repos, draft } = await setup();
    const result = await store
      .getState()
      .scheduleWhileWriting(draft, must(lines(draft)[0]).id, { tabId: 'sat' });
    if (!result.ok) throw new Error('not scheduled');
    const deleted = must(await store.getState().deleteCard(draft.id));
    expect(await repos.cards.inProject(draft.id)).toEqual([]);
    expect(store.getState().cards).toEqual([]);
    await store.getState().restoreCard(deleted);
    expect((await repos.cards.inProject(draft.id)).map((c) => c.dueDate)).toEqual([
      '2026-12-05',
      null,
    ]);
  });
});
