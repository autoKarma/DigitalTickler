import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { fixedClock } from '@domain/clock';
import { createCard, createCompletion, localDate as d, sequentialIds } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import TodayPage from './TodayPage';

afterEach(() => {
  window.location.hash = '';
});

/** Thursday Dec 3; "Do taxes" is due today and was skipped on `earlierSkips` days. */
async function setup(earlierSkips: string[]) {
  const { store, repos } = await testStore({ firstRunDone: true });
  await repos.cards.save({
    ...createCard(
      { categoryId: 'oneTime', title: 'Do taxes', status: 'active', dueDate: d('2026-12-03') },
      testCtx(),
    ),
    id: 'c1',
  });
  await repos.completions.saveMany(
    earlierSkips.map((day) =>
      createCompletion(
        { cardId: 'c1', date: d(day), outcome: 'skipped' },
        { clock: fixedClock(`${day}T09:00:00`), newId: sequentialIds(`r${day}`) },
      ),
    ),
  );
  await repos.meta.setLastOpened(d('2026-12-03'));
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <TodayPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { repos, user: userEvent.setup() };
}

const skipToNextWeek = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: 'Skip: Do taxes' }));
  const menu = screen.getByRole('dialog', { name: 'Skip “Do taxes” to…' });
  await user.click(within(menu).getByRole('button', { name: 'File in Next week' }));
};

describe('Today: "hard to start" (WL 8.10, D-170)', () => {
  it('the third skip asks whether to break the task up; "No, just skip" closes it', async () => {
    const { repos, user } = await setup(['2026-11-20', '2026-11-27']);
    await skipToNextWeek(user);
    const dialog = await screen.findByRole('dialog', { name: 'This task looks hard to start.' });
    expect(within(dialog).getByText('“Do taxes”')).toBeInTheDocument();
    expect((await repos.cards.get('c1'))?.nudgedAt).not.toBeNull();
    await user.click(within(dialog).getByRole('button', { name: 'No, just skip' }));
    // It fades out.
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'This task looks hard to start.' })).toBeNull();
    });
    // The skip itself stands, with its Undo.
    expect(screen.getByText('Skipped “Do taxes” → Next week')).toBeInTheDocument();
  });

  it('a second skip does not ask', async () => {
    const { user } = await setup(['2026-11-27']);
    await skipToNextWeek(user);
    expect(await screen.findByText('Skipped “Do taxes” → Next week')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: 'This task looks hard to start.' })).toBeNull();
  });
});
