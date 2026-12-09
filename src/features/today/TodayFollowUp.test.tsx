import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, localDate as d, type CardInput } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import TodayPage from './TodayPage';

afterEach(() => {
  window.location.hash = '';
});

// The test store's clock is Thursday, Dec 3 2026, at noon.
async function setup(input: Partial<CardInput>) {
  const { store, repos } = await testStore({ firstRunDone: true });
  const card = {
    ...createCard(
      { categoryId: 'oneTime', status: 'active', dueDate: d('2026-12-03'), ...input },
      testCtx(),
    ),
    id: 'c1',
  };
  await repos.cards.save(card);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <TodayPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos };
}

describe('Follow up from the toast (D-191, D-193)', () => {
  it('offers Follow up beside Undo after a one-time card is done, and opens the new card', async () => {
    const { store, repos } = await setup({ title: 'Call the doctor' });
    await userEvent.click(screen.getByRole('button', { name: 'Done: Call the doctor' }));
    await screen.findByText('Done: “Call the doctor”');
    // The toast fades in; on a busy machine it can be found before it is visible.
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Undo' })).toBeVisible();
    });

    await userEvent.click(screen.getByRole('button', { name: 'Follow up' }));
    expect(window.location.hash).toBe('#/new');
    expect(store.getState().followUpDraft).toMatchObject({
      title: 'Follow up: Call the doctor',
      followUpOf: 'c1',
      dueDate: '2026-12-04',
    });
    // The original stays done; the follow-up isn't saved yet.
    expect(await repos.cards.list()).toMatchObject([{ id: 'c1', status: 'done' }]);
  });

  it('does not offer Follow up for a daily card', async () => {
    await setup({ title: 'Make the bed', categoryId: 'daily', dueDate: null });
    await userEvent.click(screen.getByRole('button', { name: 'Done: Make the bed' }));
    await screen.findByText('Done: “Make the bed”');
    // The toast fades in; on a busy machine it can be found before it is visible.
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Undo' })).toBeVisible();
    });
    expect(screen.queryByRole('button', { name: 'Follow up' })).not.toBeInTheDocument();
  });
});
