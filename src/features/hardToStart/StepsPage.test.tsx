import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, type Card } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import StepsPage from './StepsPage';

afterEach(() => {
  window.location.hash = '';
});

async function setup(card: Partial<Card> = {}, mode: 'daysSeasons' | 'classic' = 'daysSeasons') {
  const { store, repos } = await testStore({ firstRunDone: true, mode });
  const saved = {
    ...createCard(
      { categoryId: 'oneTime', title: 'Do taxes', status: 'active', tabId: 'nextWeek', ...card },
      testCtx(),
    ),
    id: 'c1',
  };
  await repos.cards.save(saved);
  await store.getState().load();
  window.location.hash = '#/card/c1/steps';
  render(
    <StoreProvider store={store}>
      <StepsPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, user: userEvent.setup() };
}

describe('StepsPage (WL 8.10.3, D-170)', () => {
  it('in Classic, makes the cards a week from today (D-172)', async () => {
    const { store, user } = await setup({ tabId: 'd3' }, 'classic');
    expect(screen.getByText(/Each becomes a card a week from today/)).toBeVisible();
    await user.type(screen.getByRole('textbox', { name: 'Steps' }), 'Find forms');
    await user.click(screen.getByRole('button', { name: 'Make 1 card' }));
    // The toast fades in: wait for it to be fully shown.
    await waitFor(() => {
      expect(screen.getByText('Made 1 card a week from today')).toBeVisible();
    });
    const steps = store.getState().cards.filter((c) => c.id !== 'c1');
    expect(steps.map((c) => [c.tabId, c.dueDate])).toEqual([[null, '2026-12-10']]);
  });

  it('makes a card per step behind Next week, finishes the card, and offers Undo', async () => {
    const { repos, store, user } = await setup();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Break “Do taxes” into steps' }),
    ).toBeVisible();
    expect(screen.getByText(/“Do taxes” is then marked done/)).toBeVisible();
    const make = screen.getByRole('button', { name: 'Make 0 cards' });
    expect(make).toBeDisabled();
    await user.type(
      screen.getByRole('textbox', { name: 'Steps' }),
      'Find forms{Enter}{Enter}Call accountant',
    );
    await user.click(screen.getByRole('button', { name: 'Make 2 cards' }));
    await waitFor(() => {
      expect(screen.getByText('Made 2 cards in Next week')).toBeVisible();
    });
    expect(window.location.hash).toBe('#/');
    expect((await repos.cards.get('c1'))?.status).toBe('done');
    const steps = store.getState().cards.filter((c) => c.id !== 'c1');
    expect(steps.map((c) => [c.title, c.tabId])).toEqual([
      ['Find forms', 'nextWeek'],
      ['Call accountant', 'nextWeek'],
    ]);
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(store.getState().cards).toHaveLength(1);
    });
    expect((await repos.cards.get('c1'))?.status).toBe('active');
  });

  it('says a repeating card keeps repeating', async () => {
    await setup({
      categoryId: 'recurring',
      tabId: null,
      recurrence: {
        freq: 'weekly',
        interval: 1,
        byWeekday: [6],
        start: '2026-12-05' as Card['dueDate'] & string,
        end: { type: 'never' },
      },
      dueDate: '2026-12-05' as Card['dueDate'],
    });
    expect(screen.getByText(/“Do taxes” keeps repeating as usual/)).toBeVisible();
  });

  it('says when the card is no longer waiting to be done', async () => {
    await setup({ status: 'done', doneAt: '2026-12-01T10:00:00.000Z' });
    expect(screen.getByText('This card isn’t waiting to be done any more.')).toBeVisible();
  });
});
