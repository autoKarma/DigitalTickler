import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, localDate as d, type CardInput, type RecurrenceRule } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import TodayPage from './TodayPage';
import { DOUBLE_TAP_MS } from './TodayCard';

afterEach(() => {
  window.location.hash = '';
});

const weekly: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [1, 4],
  start: d('2026-11-02'),
  end: { type: 'never' },
};

/** Thursday Dec 3 2026 at noon; the app was last opened (and caught up) on `lastOpened`. */
async function setup(cards: Partial<CardInput>[], lastOpened = '2026-12-02') {
  const { store, repos } = await testStore({ firstRunDone: true });
  await repos.cards.saveMany(
    cards.map((input, i) => ({
      ...createCard(
        { categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...input },
        testCtx(),
      ),
      id: `c${String(i)}`,
    })),
  );
  await repos.meta.setLastOpened(d(lastOpened));
  await repos.meta.setCatchUpFrom(d(lastOpened));
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <TodayPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos };
}

const banner = () => screen.queryByRole('region', { name: 'Catch up' });

describe('Today: catch-up banner (WL 8.8, D-084)', () => {
  it('shows how many cards from past days are unmarked, and links to catch-up', async () => {
    await setup(
      [
        { categoryId: 'daily', filedOn: d('2026-11-20') },
        { categoryId: 'daily', filedOn: d('2026-11-20') },
      ],
      '2026-12-01',
    );
    const region = banner();
    if (!region) throw new Error('no banner');
    expect(within(region).getByText('2 cards from past days aren’t marked.')).toBeVisible();
    expect(within(region).getByRole('link', { name: 'Catch up' })).toHaveAttribute(
      'href',
      '#/catch-up',
    );
  });

  it('says "1 card … isn’t"', async () => {
    await setup([{ categoryId: 'daily', filedOn: d('2026-11-20') }]);
    expect(screen.getByText('1 card from past days isn’t marked.')).toBeVisible();
  });

  it('has no banner when nothing is unmarked', async () => {
    await setup([{ categoryId: 'daily', filedOn: d('2026-12-03') }]);
    expect(banner()).toBeNull();
  });

  it('Leave blank hides it for good, and Undo brings it back', async () => {
    const { repos } = await setup([{ categoryId: 'daily', filedOn: d('2026-11-20') }]);
    await userEvent.click(screen.getByRole('button', { name: 'Leave blank' }));
    await waitFor(() => {
      expect(banner()).toBeNull();
    });
    await waitFor(() => {
      expect(screen.getByText('Past days left blank')).toBeVisible();
    });
    expect(await repos.meta.catchUpFrom()).toBe('2026-12-03');
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(banner()).not.toBeNull();
    });
  });
});

describe('Today: overdue one-time cards (D-061, D-084)', () => {
  it('are still on Today, tagged with the day they were due', async () => {
    await setup([
      { title: 'Pay rent', dueDate: d('2026-12-02') },
      { title: 'Call mom', dueDate: d('2026-12-03') },
    ]);
    const card = screen.getByRole('article', { name: 'Pay rent' });
    expect(within(card).getByText('Due Wed, Dec 2')).toBeVisible();
    expect(
      within(screen.getByRole('article', { name: 'Call mom' })).queryByText(/^Due /),
    ).toBeNull();
  });

  it('completing it on Today also clears it from catch-up', async () => {
    await setup([{ title: 'Pay rent', dueDate: d('2026-12-02') }]);
    expect(banner()).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Done: Pay rent' }));
    await waitFor(() => {
      expect(banner()).toBeNull();
    });
  });
});

describe('Today: recurring cards, double tap for a one-off date (WL 8.7)', () => {
  const recurring: Partial<CardInput> = {
    title: 'Gym',
    categoryId: 'recurring',
    recurrence: weekly,
    dueDate: d('2026-12-03'),
    filedOn: d('2026-11-02'),
  };

  it('a single tap still skips, after a moment', async () => {
    const { repos } = await setup([recurring], '2026-12-03');
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Gym' }));
    expect(screen.getByRole('article', { name: 'Gym' })).toBeVisible();
    await waitFor(() => {
      expect(screen.getByText('Skipped “Gym”')).toBeVisible();
    });
    expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-07');
  });

  it('a double tap opens the folders with a date, and moves only this time', async () => {
    const { repos } = await setup([recurring], '2026-12-03');
    const skip = screen.getByRole('button', { name: 'Skip: Gym' });
    await userEvent.dblClick(skip);
    const menu = await screen.findByRole('dialog', { name: 'Skip “Gym” to…' });
    await userEvent.click(within(menu).getByRole('button', { name: 'Pick a date…' }));
    await userEvent.type(within(menu).getByLabelText('Date'), '2026-12-05');
    await userEvent.click(within(menu).getByRole('button', { name: 'File' }));
    await waitFor(() => {
      expect(screen.getByText('Skipped “Gym” → Sat, Dec 5')).toBeVisible();
    });
    // Wait past the double-tap window: no extra skip follows.
    await act(() => new Promise((resolve) => setTimeout(resolve, DOUBLE_TAP_MS + 50)));
    expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-05');
    const records = await repos.completions.forCard('c0');
    expect(records).toMatchObject([{ date: '2026-12-03', outcome: 'skipped' }]);
  });

  it('“Keep it for today” closes the menu without skipping', async () => {
    const { repos } = await setup([recurring], '2026-12-03');
    await userEvent.dblClick(screen.getByRole('button', { name: 'Skip: Gym' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Keep it for today' }));
    await act(() => new Promise((resolve) => setTimeout(resolve, DOUBLE_TAP_MS + 50)));
    expect(screen.getByRole('article', { name: 'Gym' })).toBeVisible();
    expect(await repos.completions.forCard('c0')).toEqual([]);
  });
});
