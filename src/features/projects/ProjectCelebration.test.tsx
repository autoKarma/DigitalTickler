import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { checklistItem, type Card, type ChecklistItem } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testStore } from '../../test/store';
import { PARTY_MS, ProjectCelebration } from './ProjectCelebration';

const lines = (card: Card | undefined) =>
  (card?.details ?? []).filter((b): b is ChecklistItem => b.type === 'checklist');

/** A filed project in Someday whose last subtask has just been ticked. */
async function finished() {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  await store.getState().load();
  const filed = await store.getState().fileDraft({
    ...store.getState().newDraft('project'),
    title: 'Kitchen remodel',
    details: [checklistItem('Pick tiles', ctx)],
  });
  if (!filed.ok) throw new Error('not filed');
  render(
    <StoreProvider store={store}>
      <ProjectCelebration />
      <StoreToast />
    </StoreProvider>,
  );
  const [tiles] = lines(filed.card);
  await act(async () => {
    await store.getState().tickSubtask(filed.card.id, tiles?.id ?? '', true);
  });
  return { store, repos, id: filed.card.id };
}

const question = () => screen.getByRole('dialog', { name: '“Kitchen remodel” is done' });

describe('ProjectCelebration (WL 8.6, part 6.5)', () => {
  it('congratulates, then asks by itself after a moment', async () => {
    await finished();
    // Announced: in a status region of its own (the toasts have another).
    const cheer = screen.getByText('Congratulations!').closest('[role="status"]');
    expect(cheer).toHaveTextContent('“Kitchen remodel” is done.');
    expect(
      await screen.findByRole(
        'dialog',
        { name: '“Kitchen remodel” is done' },
        { timeout: PARTY_MS + 1000 },
      ),
    ).toBeVisible();
    expect(screen.queryByText('Congratulations!')).not.toBeInTheDocument();
  });

  it('a tap skips to the question; Archive puts the project in Archive, with Undo', async () => {
    const { store, repos, id } = await finished();
    await userEvent.click(screen.getByRole('button', { name: /Congratulations!/ }));
    await userEvent.click(within(question()).getByRole('button', { name: 'Archive' }));
    expect(await screen.findByText('Archived “Kitchen remodel”')).toBeInTheDocument();
    expect(store.getState().celebration).toBeNull();
    expect((await repos.cards.get(id))?.status).toBe('archived');

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect((await repos.cards.get(id))?.status).toBe('active');
    });
  });

  it('closing the question archives it too', async () => {
    const { repos, id } = await finished();
    await userEvent.click(screen.getByRole('button', { name: /Congratulations!/ }));
    expect(question()).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await waitFor(async () => {
      expect((await repos.cards.get(id))?.status).toBe('archived');
    });
  });

  it('Do it again picks a folder: the project goes there with its subtasks unticked', async () => {
    const { repos, id } = await finished();
    await userEvent.click(screen.getByRole('button', { name: /Congratulations!/ }));
    await userEvent.click(within(question()).getByRole('button', { name: 'Do it again…' }));
    const menu = await screen.findByRole('dialog', { name: 'Do “Kitchen remodel” again in…' });
    // Cancel goes back to the question.
    await userEvent.click(within(menu).getByRole('button', { name: 'Cancel' }));
    await userEvent.click(await within(question()).findByRole('button', { name: 'Do it again…' }));
    const again = await screen.findByRole('dialog', { name: 'Do “Kitchen remodel” again in…' });
    await userEvent.click(within(again).getByRole('button', { name: /Next month/ }));
    expect(
      await screen.findByText('“Kitchen remodel” is in Next month, to do again'),
    ).toBeInTheDocument();
    const saved = await repos.cards.get(id);
    expect(saved).toMatchObject({ status: 'active', tabId: 'nextMonth' });
    expect(lines(saved).map((l) => l.checked)).toEqual([false]);
  });
});
