import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import type { TodayTable } from '@domain/advance';
import { createCard, localDate as d, type Card } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import TodayPage from './TodayPage';

/** Without the fields added in Phase 7 (`pauses`, `color`), as an older version saved it. */
function asSavedBefore(card: Card): Card {
  const old: Record<string, unknown> = { ...card };
  delete old.pauses;
  delete old.color;
  return old as unknown as Card;
}

it('a Today table saved by an older version opens the Finished today sheet, and Put back works (regression)', async () => {
  const user = userEvent.setup();
  const { store, repos } = await testStore({ firstRunDone: true });
  const bed = {
    ...createCard({ categoryId: 'daily', title: 'Make bed', status: 'active' }, testCtx()),
    id: 'bed',
  };
  const mom = {
    ...createCard(
      { categoryId: 'oneTime', title: 'Call mom', status: 'active', tabId: 'nextWeek' },
      testCtx(),
    ),
    id: 'mom',
  };
  await repos.cards.saveMany([bed, mom]);
  await repos.meta.setLastOpened(d('2026-12-03'));
  await repos.meta.setTodayTable({
    date: d('2026-12-03'),
    gaps: [],
    done: ['bed'],
    skipped: ['mom'],
    finished: {
      bed: { before: asSavedBefore(bed), added: [], replaced: [] },
      mom: {
        before: asSavedBefore({ ...mom, tabId: null, dueDate: d('2026-12-03') }),
        added: [],
        replaced: [],
      },
    },
    // Saved by that older version, before the areas on Today (D-182).
  } as unknown as TodayTable);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <TodayPage />
      <StoreToast />
    </StoreProvider>,
  );

  await user.click(screen.getByRole('button', { name: '1 skipped: show what’s finished today' }));
  const sheet = screen.getByRole('dialog', { name: 'Finished today' });
  expect(within(sheet).getByRole('img', { name: 'Make bed' })).toBeVisible();
  expect(within(sheet).getByRole('img', { name: 'Call mom' })).toBeVisible();
  await user.click(within(sheet).getByRole('button', { name: 'Put “Make bed” back on Today' }));
  expect(await screen.findByText('Back on Today: “Make bed”')).toBeVisible();

  // The card in the database keeps its current fields.
  const saved = await repos.cards.get('bed');
  expect(saved?.pauses).toEqual([]);
  expect(saved?.color).toBeNull();
});
