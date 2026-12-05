/** A paused card in the editor (part 7.2c, D-139): how long, and Resume now. */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, localDate as d, type Card, type RecurrenceRule } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import EditCardPage from './EditCardPage';

afterEach(() => {
  window.location.hash = '';
});

// The test store's clock is Thursday, Dec 3 2026.
const saturdays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [6],
  start: d('2026-11-07'),
  end: { type: 'never' },
};

async function setup(card: Partial<Card>) {
  const { store, repos } = await testStore({ firstRunDone: true });
  const saved = createCard(
    {
      categoryId: 'recurring',
      title: 'Water plants',
      status: 'active',
      recurrence: saturdays,
      ...card,
    },
    testCtx(),
  );
  await repos.cards.save(saved);
  await store.getState().load();
  window.location.hash = `#/card/${saved.id}`;
  render(
    <StoreProvider store={store}>
      <EditCardPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { repos, card: saved };
}

describe('a paused card in the editor', () => {
  it('says how long it is paused, and Resume now brings it back, with Undo', async () => {
    const { repos, card } = await setup({
      dueDate: d('2026-12-19'),
      pauses: [{ from: d('2026-12-01'), until: d('2026-12-19') }],
    });
    expect(screen.getByText('Paused till Dec 19')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Resume now' }));
    expect(await screen.findByText('“Water plants” is back on its schedule')).toBeInTheDocument();
    expect(screen.queryByText(/Paused till/)).not.toBeInTheDocument();
    expect(await repos.cards.get(card.id)).toMatchObject({
      dueDate: '2026-12-05',
      pauses: [{ from: '2026-12-01', until: '2026-12-03' }],
    });

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect((await repos.cards.get(card.id))?.dueDate).toBe('2026-12-19');
    });
    expect(await screen.findByText('Paused till Dec 19')).toBeVisible();
    // Saving afterwards keeps it paused.
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      expect((await repos.cards.get(card.id))?.pauses).toEqual([
        { from: '2026-12-01', until: '2026-12-19' },
      ]);
    });
  });

  it('a card paused in Someday just says Paused', async () => {
    await setup({ tabId: 'someday', pauses: [{ from: d('2026-12-01'), until: null }] });
    expect(screen.getByText('Paused')).toBeVisible();
  });

  it('a card that isn’t paused shows nothing about pausing', async () => {
    await setup({ dueDate: d('2026-12-05') });
    expect(screen.queryByRole('button', { name: 'Resume now' })).not.toBeInTheDocument();
  });
});
