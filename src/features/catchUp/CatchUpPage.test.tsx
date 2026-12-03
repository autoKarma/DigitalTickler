import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, localDate as d, type CardInput } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import CatchUpPage from './CatchUpPage';

afterEach(() => {
  window.location.hash = '';
});

/** Thursday Dec 3 2026 at noon; last opened and caught up on Monday Nov 30. */
async function setup(cards: Partial<CardInput>[], lastOpened = '2026-11-30') {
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
      <CatchUpPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos };
}

const day = (name: string | RegExp) => screen.getByRole('region', { name });
const pressed = (button: HTMLElement) => button.getAttribute('aria-pressed');

describe('CatchUpPage (WL 8.8; D-084)', () => {
  it('lists past days newest first, yesterday named, with each card', async () => {
    await setup([
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-01') },
      { title: 'Pay rent', dueDate: d('2026-11-30') },
    ]);
    expect(screen.getByRole('heading', { level: 1, name: 'Catch up' })).toBeVisible();
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual([
      'Yesterday · Wednesday, December 2',
      'Tuesday, December 1',
      'Monday, November 30',
    ]);
    expect(within(day('Monday, November 30')).getAllByText('Pay rent')[0]).toBeVisible();
    expect(within(day('Tuesday, December 1')).getAllByText('Make the bed')[0]).toBeVisible();
  });

  it('marks a daily card done or skipped on a past day; tapping again clears it', async () => {
    const { repos } = await setup([
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-02') },
    ]);
    const row = within(day(/^Yesterday/));
    const done = row.getByRole('button', { name: 'Done' });
    const skipped = row.getByRole('button', { name: 'Skipped' });
    expect(pressed(done)).toBe('false');

    await userEvent.click(done);
    await waitFor(() => {
      expect(pressed(done)).toBe('true');
    });
    expect((await repos.completions.forCardOn('c0', d('2026-12-02')))[0]?.outcome).toBe(
      'completed',
    );
    expect(screen.getByText('All marked.')).toBeVisible();

    await userEvent.click(skipped);
    await waitFor(() => {
      expect(pressed(skipped)).toBe('true');
    });
    expect(pressed(done)).toBe('false');
    expect(
      (await repos.completions.forCardOn('c0', d('2026-12-02'))).map((r) => r.outcome),
    ).toEqual(['skipped']);

    await userEvent.click(skipped);
    await waitFor(() => {
      expect(pressed(skipped)).toBe('false');
    });
    expect(await repos.completions.forCardOn('c0', d('2026-12-02'))).toEqual([]);
  });

  it('a missed one-time card is the same card as on Today; Done that day finishes it', async () => {
    const { repos } = await setup([{ title: 'Pay rent', dueDate: d('2026-12-01') }]);
    const row = within(day('Tuesday, December 1'));
    expect(row.getByText('Same card as on Today')).toBeVisible();
    expect(row.queryByRole('button', { name: 'Skipped' })).toBeNull();
    await userEvent.click(row.getByRole('button', { name: 'Done that day' }));
    await waitFor(() => {
      expect(row.getByText('Done, and off Today')).toBeVisible();
    });
    expect((await repos.cards.get('c0'))?.status).toBe('done');
    // Still listed, so it can be taken back.
    await userEvent.click(row.getByRole('button', { name: 'Done that day' }));
    await waitFor(() => {
      expect(row.getByText('Same card as on Today')).toBeVisible();
    });
    expect((await repos.cards.get('c0'))?.status).toBe('active');
  });

  it('Finish leaves the rest blank, goes to Today, and offers Undo', async () => {
    window.location.hash = '#/catch-up';
    const { repos, store } = await setup([
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-02') },
    ]);
    expect(
      screen.getByText(
        'Anything you leave unmarked stays blank. Missed one-time cards stay on Today.',
      ),
    ).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/');
    });
    expect(await repos.meta.catchUpFrom()).toBe('2026-12-03');
    expect(await repos.completions.forCard('c0')).toEqual([]);
    await waitFor(() => {
      expect(screen.getByText('Unmarked days left blank')).toBeVisible();
    });
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(store.getState().catchUpFrom).toBe('2026-11-30');
    });
  });

  it('Finish with everything marked shows no toast', async () => {
    await setup([{ title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-02') }]);
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => {
      expect(screen.getByText('All marked.')).toBeVisible();
    });
    await userEvent.click(screen.getByRole('button', { name: 'Finish' }));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/');
    });
    expect(screen.queryByText('Unmarked days left blank')).toBeNull();
  });

  it('says when there is nothing to catch up on', async () => {
    await setup([], '2026-12-03');
    expect(screen.getByText('Nothing to catch up on.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Back' })).toBeVisible();
  });
});
