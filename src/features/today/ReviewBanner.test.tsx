import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, localDate as d, type CardInput } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import { ReviewBanner } from './ReviewBanner';

/** Sunday Dec 6 2026 (the default review day) unless `now` says otherwise. */
async function setup(cards: Partial<CardInput>[], now = '2026-12-06T10:00:00') {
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
  await repos.meta.setLastOpened(d('2026-12-05'));
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <ReviewBanner />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos };
}

const banner = () => screen.queryByRole('region', { name: 'Weekly review' });

describe('Today: weekly review banner (WL 8.9, D-167)', () => {
  it('on the review day, says how many cards to look over and links to the review', async () => {
    await setup([{ tabId: 'nextWeek' }, { categoryId: 'idea', tabId: 'thisMonth' }]);
    const region = banner();
    if (!region) throw new Error('no banner');
    expect(within(region).getByText('Weekly review: 2 cards to look over.')).toBeVisible();
    expect(within(region).getByRole('link', { name: 'Review' })).toHaveAttribute(
      'href',
      '#/review',
    );
  });

  it('says "1 card"', async () => {
    await setup([{ tabId: 'nextWeek' }]);
    expect(screen.getByText('Weekly review: 1 card to look over.')).toBeVisible();
  });

  it('is still there later in the week when the review was missed', async () => {
    await setup([{ tabId: 'nextWeek' }], '2026-12-09T10:00:00');
    expect(banner()).toBeVisible();
  });

  it('is not shown when no folder up for review has cards', async () => {
    await setup([{ tabId: 'someday' }]);
    expect(banner()).toBeNull();
  });

  it('"Not now" hides it for today, with Undo', async () => {
    const user = userEvent.setup();
    const { repos } = await setup([{ tabId: 'nextWeek' }]);
    await user.click(screen.getByRole('button', { name: 'Not now' }));
    // The toast shows once "Not now" is saved.
    expect(await screen.findByText('Weekly review put off until tomorrow')).toBeVisible();
    expect(banner()).toBeNull();
    expect(await repos.meta.reviewSnoozedOn()).toBe('2026-12-06');
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('region', { name: 'Weekly review' })).toBeVisible();
  });
});
