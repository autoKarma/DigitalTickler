import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createCard, localDate as d, type Card } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import TodayPage from './TodayPage';

// The test store's clock is Thursday, Dec 3 2026, at noon.
const card = (id: string, input: Partial<Card>): Card => ({
  ...createCard(
    { categoryId: 'oneTime', status: 'active', dueDate: d('2026-12-03'), ...input },
    testCtx(),
  ),
  id,
});

async function setup(cards: Card[]) {
  const { store, repos } = await testStore({ firstRunDone: true });
  for (const c of cards) await repos.cards.save(c);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <TodayPage />
    </StoreProvider>,
  );
}

const onTable = (title: string) =>
  within(screen.getByRole('list', { name: 'Today’s cards' })).getByRole('article', {
    name: title,
  });

describe('the "↳ from" line on a follow-up card (D-191, D-194)', () => {
  it('names the card it came from', async () => {
    await setup([
      card('a', {
        title: 'Call the doctor',
        status: 'done',
        doneAt: '2026-12-02T10:00:00.000Z',
        dueDate: d('2026-12-02'),
      }),
      card('b', { title: 'Follow up: Call the doctor', followUpOf: 'a' }),
      card('c', { title: 'Pay rent' }),
    ]);
    const followUp = onTable('Follow up: Call the doctor');
    expect(within(followUp).getByText('↳ from Call the doctor')).toBeVisible();
    expect(within(followUp).getByText('Follows up “Call the doctor”')).toBeInTheDocument();
    expect(within(onTable('Pay rent')).queryByText(/↳ from/)).not.toBeInTheDocument();
  });

  it('shows nothing when the original was deleted', async () => {
    await setup([card('b', { title: 'Follow up: Call the doctor', followUpOf: 'gone' })]);
    expect(
      within(onTable('Follow up: Call the doctor')).queryByText(/↳ from/),
    ).not.toBeInTheDocument();
  });
});
