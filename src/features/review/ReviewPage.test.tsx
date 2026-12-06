import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { createCard, localDate as d, type CardInput } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import ReviewPage from './ReviewPage';

afterEach(() => {
  window.location.hash = '';
});

async function setup(cards: Partial<CardInput>[], now: string, reviewDoneOn?: string) {
  const { store, repos } = await testStore({ firstRunDone: true }, now);
  await repos.cards.saveMany(
    cards.map((input, i) => ({
      ...createCard(
        { categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...input },
        testCtx(),
      ),
      id: `c${String(i)}`,
    })),
  );
  await repos.meta.setLastOpened(d(now.slice(0, 10)));
  if (reviewDoneOn) await repos.meta.setReviewDoneOn(d(reviewDoneOn));
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <ReviewPage />
    </StoreProvider>,
  );
}

const section = (name: string) => screen.getByRole('region', { name });

describe('Weekly review page (WL 8.9, part 9.1)', () => {
  it('shows Next week and This month mid-month, with their cards; only Next week skips', async () => {
    await setup(
      [
        { title: 'Call the plumber', tabId: 'nextWeek' },
        { title: 'Plan a party', categoryId: 'idea', tabId: 'thisMonth' },
        { title: 'Someday thing', tabId: 'someday' },
      ],
      '2026-12-06T10:00:00',
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Weekly review' })).toBeVisible();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['Next week', 'This month']);
    expect(
      within(section('Next week')).getByRole('button', { name: 'Call the plumber' }),
    ).toBeVisible();
    expect(within(section('Next week')).getByText('Cards left here get a skip.')).toBeVisible();
    expect(within(section('This month')).getByText('1 card')).toBeVisible();
    expect(within(section('This month')).queryByText('Cards left here get a skip.')).toBeNull();
    expect(screen.queryByText('Someday thing')).toBeNull();
  });

  it("at the month's last review, adds Next month and the coming season, and This month skips", async () => {
    await setup(
      [
        { tabId: 'thisMonth' },
        { title: 'January thing', tabId: 'nextMonth' },
        { title: 'Winter thing', tabId: 'winter' },
      ],
      '2026-12-27T10:00:00',
    );
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['This month', 'Next month', 'Winter']);
    expect(within(section('This month')).getByText('Cards left here get a skip.')).toBeVisible();
  });

  it('tapping a card opens it in the editor', async () => {
    const user = userEvent.setup();
    await setup([{ title: 'Call the plumber', tabId: 'nextWeek' }], '2026-12-06T10:00:00');
    await user.click(screen.getByRole('button', { name: 'Call the plumber' }));
    expect(window.location.hash).toBe('#/card/c0');
  });

  it('says when the next review is, when there is nothing to review', async () => {
    await setup([{ tabId: 'nextWeek' }], '2026-12-08T10:00:00', '2026-12-06');
    expect(screen.getByText(/There’s nothing to review right now/)).toBeVisible();
    expect(screen.getByText(/Sunday, December 13/)).toBeVisible();
  });
});
