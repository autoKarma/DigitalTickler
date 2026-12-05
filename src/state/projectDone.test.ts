import { describe, expect, it } from 'vitest';
import { checklistItem, type Card, type ChecklistItem } from '@domain/model';
import { testStore } from '../test/store';

const lines = (card: Card | undefined) =>
  (card?.details ?? []).filter((b): b is ChecklistItem => b.type === 'checklist');

/** A filed project in Someday with two subtasks, "Pick tiles" and "Call plumber". */
async function setup() {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  await store.getState().load();
  const draft: Card = {
    ...store.getState().newDraft('project'),
    title: 'Kitchen remodel',
    details: [checklistItem('Pick tiles', ctx), checklistItem('Call plumber', ctx)],
  };
  const filed = await store.getState().fileDraft(draft);
  if (!filed.ok) throw new Error('not filed');
  const [tiles, plumber] = lines(filed.card);
  if (!tiles || !plumber) throw new Error('no lines');
  return { store, repos, project: filed.card, tiles, plumber };
}

const subtaskCards = (store: Awaited<ReturnType<typeof setup>>['store'], id: string) =>
  store.getState().cards.filter((c) => c.projectId === id);

describe('finishing a project (WL 8.6, D-128)', () => {
  it('celebrates when the last subtask is ticked on the card, and not before', async () => {
    const { store, project, tiles, plumber } = await setup();
    await store.getState().tickSubtask(project.id, tiles.id, true);
    expect(store.getState().celebration).toBeNull();
    await store.getState().tickSubtask(project.id, plumber.id, true);
    expect(store.getState().celebration).toEqual({
      projectId: project.id,
      title: 'Kitchen remodel',
    });
  });

  it('celebrates when the last subtask card is completed on its own, e.g. on Today', async () => {
    const { store, project, tiles } = await setup();
    await store.getState().tickSubtask(project.id, tiles.id, true);
    const plumberCard = subtaskCards(store, project.id).find((c) => c.status === 'active');
    if (!plumberCard) throw new Error('no card');
    await store.getState().scheduleSubtask(plumberCard.id, { tabId: 'thu' });
    await store.getState().completeOnTable(plumberCard.id);
    expect(store.getState().celebration?.projectId).toBe(project.id);
  });

  it('celebrates when the editor saves the project with every line ticked', async () => {
    const { store, project } = await setup();
    const current = store.getState().cards.find((c) => c.id === project.id);
    if (!current) throw new Error('no project');
    await store.getState().saveEdits({
      ...current,
      details: current.details.map((b) => (b.type === 'checklist' ? { ...b, checked: true } : b)),
    });
    expect(store.getState().celebration?.projectId).toBe(project.id);
  });

  it('celebrates when the whole project is completed from its title', async () => {
    const { store, project } = await setup();
    await store.getState().completeInBox(project.id);
    expect(store.getState().celebration?.projectId).toBe(project.id);
  });

  it('archives the finished project, and Undo puts it back', async () => {
    const { store, repos, project, tiles, plumber } = await setup();
    await store.getState().tickSubtask(project.id, tiles.id, true);
    await store.getState().tickSubtask(project.id, plumber.id, true);
    const change = await store.getState().archiveFinished();
    expect(store.getState().celebration).toBeNull();
    expect(await repos.cards.get(project.id)).toMatchObject({
      status: 'archived',
      tabId: 'archive',
    });
    if (!change) throw new Error('no change');
    await store.getState().undoProjectChange(change);
    expect(await repos.cards.get(project.id)).toMatchObject({ status: 'active', tabId: 'someday' });
  });

  it('reschedules it to do again: lines unticked, subtasks reopened and back with it', async () => {
    const { store, repos, project, tiles, plumber } = await setup();
    await store.getState().tickSubtask(project.id, tiles.id, true);
    await store.getState().tickSubtask(project.id, plumber.id, true);
    const change = await store.getState().redoFinished({ tabId: 'nextMonth' });
    const saved = await repos.cards.get(project.id);
    expect(saved).toMatchObject({ status: 'active', tabId: 'nextMonth' });
    expect(lines(saved).map((l) => l.checked)).toEqual([false, false]);
    expect(
      (await repos.cards.inProject(project.id)).map((c) => [c.status, c.tabId, c.dueDate]),
    ).toEqual([
      ['active', null, null],
      ['active', null, null],
    ]);

    if (!change) throw new Error('no change');
    await store.getState().undoProjectChange(change);
    expect(lines(await repos.cards.get(project.id)).map((l) => l.checked)).toEqual([true, true]);
    expect((await repos.cards.inProject(project.id)).map((c) => c.status)).toEqual([
      'done',
      'done',
    ]);
  });

  it('a project completed from its title leaves today’s done pile when rescheduled', async () => {
    const { store, project } = await setup();
    await store.getState().completeInBox(project.id);
    expect(store.getState().table.done).toEqual([project.id]);
    const change = await store.getState().redoFinished({ tabId: 'someday' });
    expect(store.getState().table.done).toEqual([]);
    expect(store.getState().cards.find((c) => c.id === project.id)?.status).toBe('active');
    if (!change) throw new Error('no change');
    await store.getState().undoProjectChange(change);
    expect(store.getState().table.done).toEqual([project.id]);
  });

  it('does nothing when there is nothing to celebrate', async () => {
    const { store } = await setup();
    expect(await store.getState().archiveFinished()).toBeNull();
    expect(await store.getState().redoFinished({ tabId: 'someday' })).toBeNull();
  });
});
