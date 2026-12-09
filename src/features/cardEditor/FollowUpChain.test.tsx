import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createCard, type Card } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import EditCardPage from './EditCardPage';
import CardEditorPage from './CardEditorPage';

afterEach(() => {
  window.location.hash = '';
});

const card = (id: string, at: string, input: Partial<Card>): Card => ({
  ...createCard(
    { categoryId: 'oneTime', status: 'active', tabId: 'nextWeek', ...input },
    testCtx(),
  ),
  id,
  createdAt: at,
});

// Called → left a message → called again.
const called = card('a', '2026-12-01T09:00:00.000Z', {
  title: 'Call the doctor',
  status: 'done',
  doneAt: '2026-12-01T10:00:00.000Z',
});
const message = card('b', '2026-12-02T09:00:00.000Z', {
  title: 'Follow up: Call the doctor',
  followUpOf: 'a',
});
const again = card('c', '2026-12-03T09:00:00.000Z', { title: 'Call once more', followUpOf: 'b' });

async function editing(id: string, cards: Card[]) {
  const { store, repos } = await testStore({ firstRunDone: true });
  for (const c of cards) await repos.cards.save(c);
  await store.getState().load();
  window.location.hash = `#/card/${id}`;
  render(
    <StoreProvider store={store}>
      <EditCardPage />
    </StoreProvider>,
  );
  return store;
}

const chain = () => screen.getByRole('navigation', { name: 'Follow-ups' });
const items = () =>
  within(chain())
    .getAllByRole('listitem')
    .map((li) => li.textContent);

describe('the follow-up chain in the editor (D-191, D-194)', () => {
  it('lists the whole chain, oldest first, from any card in it', async () => {
    await editing('b', [again, called, message]);
    expect(items()).toEqual([
      'Call the doctor ✓ done',
      '↳ Follow up: Call the doctor (this card)',
      '↳ Call once more',
    ]);
  });

  it('opens the other cards, and marks this one', async () => {
    await editing('c', [again, called, message]);
    expect(within(chain()).getByRole('link', { name: 'Call the doctor' })).toHaveAttribute(
      'href',
      '#/card/a',
    );
    expect(
      within(chain()).getByRole('link', { name: 'Follow up: Call the doctor' }),
    ).toHaveAttribute('href', '#/card/b');
    expect(within(chain()).queryByRole('link', { name: 'Call once more' })).toBeNull();
    expect(within(chain()).getByText('Call once more')).toHaveAttribute('aria-current', 'page');
  });

  it('shows on the original too', async () => {
    await editing('a', [called, message]);
    expect(items()).toEqual(['Call the doctor (this card) ✓ done', '↳ Follow up: Call the doctor']);
  });

  it('shows a deleted original as gone', async () => {
    await editing('c', [again, message]);
    expect(items()).toEqual([
      'A card since deleted',
      '↳ Follow up: Call the doctor',
      '↳ Call once more (this card)',
    ]);
  });

  it('is not there for a card in no chain', async () => {
    await editing('x', [card('x', '2026-12-01T09:00:00.000Z', { title: 'Pay rent' })]);
    expect(screen.queryByRole('navigation', { name: 'Follow-ups' })).not.toBeInTheDocument();
  });

  it('shows on a follow-up still being written', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await repos.cards.save(called);
    await store.getState().load();
    store.getState().startFollowUp('a');
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
      </StoreProvider>,
    );
    expect(items()).toEqual(['Call the doctor ✓ done', '↳ Follow up: Call the doctor (this card)']);
  });
});
