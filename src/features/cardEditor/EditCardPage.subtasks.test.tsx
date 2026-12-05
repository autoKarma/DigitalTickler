import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { checklistItem, type Card, type ChecklistItem } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testStore } from '../../test/store';
import EditCardPage from './EditCardPage';

afterEach(() => {
  window.location.hash = '';
});

const lines = (card: Card | undefined) =>
  (card?.details ?? []).filter((b): b is ChecklistItem => b.type === 'checklist');

/** A filed project, "Kitchen remodel", with two subtasks; "Pick tiles" is dated Saturday. */
async function setup(open: 'project' | 'subtask' = 'project') {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  await store.getState().load();
  const filed = await store.getState().fileDraft({
    ...store.getState().newDraft('project'),
    title: 'Kitchen remodel',
    details: [checklistItem('Pick tiles', ctx), checklistItem('Call plumber', ctx)],
  });
  if (!filed.ok) throw new Error('not filed');
  const [tilesId, plumberId] = lines(filed.card).map((l) => l.subtaskCardId ?? '');
  const tiles = store.getState().cards.find((c) => c.id === tilesId);
  if (!tiles) throw new Error('no subtask card');
  await store.getState().saveEdits({ ...tiles, dueDate: '2026-12-05' as Card['dueDate'] });
  window.location.hash = `#/card/${open === 'project' ? filed.card.id : (tilesId ?? '')}`;
  render(
    <StoreProvider store={store}>
      <EditCardPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, project: filed.card, tilesId, plumberId };
}

describe('EditCardPage: a project’s subtasks (D-117)', () => {
  it('shows where each subtask is scheduled, and a way to open its card', async () => {
    await setup();
    expect(screen.getByRole('button', { name: 'Open “Pick tiles”' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Open “Call plumber”' })).toBeVisible();
    // Only the scheduled one has a place, on its schedule button (6.3b).
    expect(
      screen.getByRole('button', { name: 'Schedule “Pick tiles”, in Saturday' }),
    ).toHaveTextContent('Sat');
    expect(screen.getByRole('button', { name: 'Schedule “Call plumber”' })).toBeVisible();
  });

  it('schedules a subtask from its line, keeping the project’s edits (6.3b)', async () => {
    const { repos, project, plumberId } = await setup();
    const title = screen.getByRole('textbox', { name: 'Title' });
    await userEvent.clear(title);
    await userEvent.type(title, 'Bathroom');
    await userEvent.click(screen.getByRole('button', { name: 'Schedule “Call plumber”' }));
    const menu = screen.getByRole('dialog', { name: 'Schedule “Call plumber”' });
    await userEvent.click(within(menu).getByRole('button', { name: 'File in Sunday' }));
    await waitFor(async () => {
      expect((await repos.cards.get(plumberId ?? ''))?.dueDate).toBe('2026-12-06');
    });
    expect(await screen.findByText('Scheduled “Call plumber” → Sunday')).toBeInTheDocument();
    expect((await repos.cards.get(project.id))?.title).toBe('Bathroom');
    // Still editing the project.
    expect(window.location.hash).toBe(`#/card/${project.id}`);
    expect(
      screen.getByRole('button', { name: 'Schedule “Call plumber”, in Sunday' }),
    ).toBeVisible();
  });

  it('sends a scheduled subtask back to the project, with Undo', async () => {
    const { repos, tilesId } = await setup();
    await userEvent.click(
      screen.getByRole('button', { name: 'Schedule “Pick tiles”, in Saturday' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Back to the project' }));
    await waitFor(async () => {
      expect((await repos.cards.get(tilesId ?? ''))?.dueDate).toBeNull();
    });
    expect(await screen.findByText('“Pick tiles” is back with the project')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect((await repos.cards.get(tilesId ?? ''))?.dueDate).toBe('2026-12-05');
    });
  });

  it('a ticked subtask can be opened but not scheduled', async () => {
    await setup();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Done: Pick tiles' }));
    expect(screen.getByRole('button', { name: 'Open “Pick tiles”' })).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Schedule “Pick tiles”/ })).toBeNull();
  });

  it('saves the project, then opens the subtask’s card', async () => {
    const { repos, project, plumberId } = await setup();
    const title = screen.getByRole('textbox', { name: 'Title' });
    await userEvent.clear(title);
    await userEvent.type(title, 'Bathroom');
    await userEvent.click(screen.getByRole('button', { name: 'Open “Call plumber”' }));
    await waitFor(() => {
      expect(window.location.hash).toBe(`#/card/${plumberId ?? ''}`);
    });
    expect((await repos.cards.get(project.id))?.title).toBe('Bathroom');
    expect((await repos.cards.get(plumberId ?? ''))?.title).toBe('Bathroom: Call plumber');
  });

  it('gives a line typed just now its card before opening it', async () => {
    const { repos, project } = await setup();
    const last = screen.getAllByRole('textbox', { name: 'Checklist item' }).at(-1);
    if (!last) throw new Error('no line');
    await userEvent.click(last);
    await userEvent.keyboard('{End}{Enter}Buy grout');
    await userEvent.click(screen.getByRole('button', { name: 'Open “Buy grout”' }));
    await waitFor(async () => {
      expect((await repos.cards.inProject(project.id)).map((c) => c.title)).toContain(
        'Kitchen remodel: Buy grout',
      );
    });
  });

  it('a subtask’s card links back to its project', async () => {
    const { project } = await setup('subtask');
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue(
      'Kitchen remodel: Pick tiles',
    );
    const link = screen.getByRole('link', { name: 'Kitchen remodel' });
    expect(link.closest('p')).toHaveTextContent('Part of Kitchen remodel');
    expect(link).toHaveAttribute('href', `#/card/${project.id}`);
  });

  it('a one-time card has no Open buttons on its lines', async () => {
    await setup('subtask');
    expect(screen.queryByRole('button', { name: /^Open “/ })).not.toBeInTheDocument();
  });
});
