import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import {
  createCard,
  createRoutine,
  localDate as d,
  type CardInput,
  type RecurrenceRule,
} from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import CatchUpPage from './CatchUpPage';

afterEach(() => {
  window.location.hash = '';
});

/** Thursday Dec 3 2026 at noon; last opened and caught up on Monday Nov 30. */
async function setup(
  cards: Partial<CardInput>[],
  lastOpened = '2026-11-30',
  routines: { name: string; cardIds: string[] }[] = [],
) {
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
  for (const routine of routines) await repos.routines.save(createRoutine(routine, testCtx()));
  await repos.meta.setLastOpened(d(lastOpened));
  await repos.meta.setCatchUpFrom(d(lastOpened));
  await store.getState().load();
  window.location.hash = '#/catch-up';
  const view = render(
    <StoreProvider store={store}>
      <CatchUpPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, view };
}

const day = (name: string | RegExp) => screen.getByRole('region', { name });
const cardsIn = (section: HTMLElement) =>
  within(section)
    .queryAllByRole('article')
    .map((card) => within(card).getByRole('heading').textContent);

describe('CatchUpPage (WL 8.8; D-084, D-086)', () => {
  it('lays past days out like Today, newest first, yesterday named', async () => {
    await setup([
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-01') },
      { title: 'Pay rent', dueDate: d('2026-11-30') },
    ]);
    expect(screen.getByRole('heading', { level: 1, name: 'Catch up' })).toBeVisible();
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Yesterday · Wednesday, December 2',
      'Tuesday, December 1',
      'Monday, November 30',
    ]);
    expect(cardsIn(day('Monday, November 30'))).toEqual(['Pay rent']);
    expect(cardsIn(day('Tuesday, December 1'))).toEqual(['Make the bed']);
    // The same tap halves as on Today.
    expect(
      within(day('Tuesday, December 1')).getByRole('button', { name: 'Done: Make the bed' }),
    ).toBeVisible();
  });

  it('lays the screen on a differently colored table', async () => {
    const { view } = await setup([{ categoryId: 'daily', filedOn: d('2026-12-02') }]);
    expect(document.documentElement.dataset.table).toBe('past');
    view.unmount();
    expect(document.documentElement.dataset.table).toBeUndefined();
  });

  it('left half: done that day, into the day’s pile, with Undo', async () => {
    const { repos } = await setup([
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-01') },
    ]);
    const tuesday = day('Tuesday, December 1');
    await userEvent.click(within(tuesday).getByRole('button', { name: 'Done: Make the bed' }));
    await waitFor(() => {
      expect(cardsIn(tuesday)).toEqual([]);
    });
    expect(within(tuesday).getByText('All marked.')).toBeVisible();
    const pile = within(tuesday).getByRole('region', { name: 'Done Tuesday, December 1' });
    expect(within(pile).getByText('1 done')).toBeVisible();
    expect((await repos.completions.forCardOn('c0', d('2026-12-01')))[0]?.outcome).toBe(
      'completed',
    );
    await waitFor(() => {
      expect(screen.getByText('Done: “Make the bed” · Tue, Dec 1')).toBeVisible();
    });

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(cardsIn(tuesday)).toEqual(['Make the bed']);
    });
    expect(await repos.completions.forCardOn('c0', d('2026-12-01'))).toEqual([]);
  });

  it('right half: skipped that day; the card leaves', async () => {
    const { repos } = await setup([
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-01') },
    ]);
    const yesterday = day(/^Yesterday/);
    await userEvent.click(within(yesterday).getByRole('button', { name: 'Skip: Make the bed' }));
    await waitFor(() => {
      expect(cardsIn(yesterday)).toEqual([]);
    });
    expect(within(yesterday).queryByRole('region')).toBeNull();
    expect(
      (await repos.completions.forCardOn('c0', d('2026-12-02'))).map((r) => r.outcome),
    ).toEqual(['skipped']);
  });

  it('a missed one-time card says "Also on Today"; Done finishes it there too', async () => {
    const { repos } = await setup([
      { title: 'Pay rent', dueDate: d('2026-12-01') },
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-02') },
    ]);
    const card = within(day('Tuesday, December 1')).getByRole('article', { name: 'Pay rent' });
    expect(within(card).getByText('Also on Today')).toBeVisible();
    await userEvent.click(within(card).getByRole('button', { name: 'Done: Pay rent' }));
    await waitFor(async () => {
      expect((await repos.cards.get('c0'))?.status).toBe('done');
    });
  });

  it('its Skip half opens the folders, as on Today, and refiles it', async () => {
    const { repos } = await setup([
      { title: 'Pay rent', dueDate: d('2026-12-01') },
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-02') },
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Pay rent' }));
    const menu = await screen.findByRole('dialog', { name: 'Skip “Pay rent” to…' });
    await userEvent.click(within(menu).getByRole('button', { name: 'File in Next week' }));
    await waitFor(() => {
      expect(screen.getByText('Skipped “Pay rent” → Next week')).toBeVisible();
    });
    expect(await repos.cards.get('c0')).toMatchObject({ tabId: 'nextWeek', dueDate: null });
    expect(await repos.completions.forCard('c0')).toMatchObject([
      { date: '2026-12-01', outcome: 'skipped' },
    ]);
  });

  it('“Keep it for today” closes the folders and leaves the card', async () => {
    await setup([
      { title: 'Pay rent', dueDate: d('2026-12-01') },
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-02') },
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Pay rent' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Keep it for today' }));
    await waitFor(() => {
      expect(cardsIn(day('Tuesday, December 1'))).toEqual(['Pay rent']);
    });
  });

  it('double-tapping a recurring card’s Skip half picks a date for the missed time (D-087)', async () => {
    const weekly: RecurrenceRule = {
      freq: 'weekly',
      interval: 1,
      byWeekday: [2],
      start: d('2026-11-03'),
      end: { type: 'never' },
    };
    const { repos } = await setup([
      {
        title: 'Gym',
        categoryId: 'recurring',
        recurrence: weekly,
        dueDate: d('2026-12-08'),
        filedOn: d('2026-11-03'),
      },
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-02') },
    ]);
    await userEvent.dblClick(screen.getByRole('button', { name: 'Skip: Gym' }));
    const menu = await screen.findByRole('dialog', { name: 'Skip “Gym” to…' });
    await userEvent.click(within(menu).getByRole('button', { name: 'Pick a date…' }));
    await userEvent.type(within(menu).getByLabelText('Date'), '2026-12-05');
    await userEvent.click(within(menu).getByRole('button', { name: 'File' }));
    await waitFor(() => {
      expect(screen.getByText('Skipped “Gym” → Sat, Dec 5')).toBeVisible();
    });
    expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-05');
    expect(await repos.completions.forCard('c0')).toMatchObject([
      { date: '2026-12-01', outcome: 'skipped' },
    ]);
  });

  it('a single tap on a recurring card’s Skip half skips that day', async () => {
    const weekly: RecurrenceRule = {
      freq: 'weekly',
      interval: 1,
      byWeekday: [2],
      start: d('2026-11-03'),
      end: { type: 'never' },
    };
    const { repos } = await setup([
      {
        title: 'Gym',
        categoryId: 'recurring',
        recurrence: weekly,
        dueDate: d('2026-12-08'),
        filedOn: d('2026-11-03'),
      },
      { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-02') },
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Gym' }));
    await waitFor(() => {
      expect(screen.getByText('Skipped “Gym” · Tue, Dec 1')).toBeVisible();
    });
    expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-08');
  });

  it('the pencil edits the card', async () => {
    await setup([{ title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-02') }]);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Make the bed' }));
    expect(window.location.hash).toBe('#/card/c0');
  });

  it('goes back to Today once every card is marked', async () => {
    await setup([{ title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-02') }]);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Make the bed' }));
    await waitFor(() => {
      expect(window.location.hash).toBe('#/');
    });
    expect(screen.queryByText('Unmarked days left blank')).toBeNull();
  });

  it('Finish leaves the rest blank, goes to Today, and offers Undo', async () => {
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

  it('says when there is nothing to catch up on', async () => {
    await setup([], '2026-12-03');
    expect(screen.getByText('Nothing to catch up on.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Back' })).toBeVisible();
  });
});

describe('routines in catch-up (part 5.4, D-111)', () => {
  /** Morning (Make bed, Stretch) since Dec 1, and a daily card of its own. */
  const morning = () =>
    setup(
      [
        { title: 'Make bed', categoryId: 'daily', filedOn: d('2026-12-01') },
        { title: 'Stretch', categoryId: 'daily', filedOn: d('2026-12-01') },
        { title: 'Walk the dog', categoryId: 'daily', filedOn: d('2026-12-02') },
      ],
      '2026-11-30',
      [{ name: 'Morning', cardIds: ['c0', 'c1'] }],
    );
  const yesterday = () => day(/^Yesterday/);
  const routineCard = (section: HTMLElement) =>
    within(section).getByRole('article', { name: 'Morning' });
  const lines = (section: HTMLElement) =>
    within(section)
      .queryAllByRole('button', { name: /^Done: (?!all)/ })
      .map((b) => b.getAttribute('aria-label'));

  it('shows a day’s routine items on one routine card, as on Today', async () => {
    await morning();
    expect(cardsIn(yesterday())).toEqual(['Morning', 'Walk the dog']);
    expect(cardsIn(day('Tuesday, December 1'))).toEqual(['Morning']);
    expect(lines(yesterday())).toEqual(['Done: Make bed', 'Done: Stretch', 'Done: Walk the dog']);
    expect(
      within(routineCard(yesterday())).getByRole('button', { name: 'Edit Morning' }),
    ).toBeVisible();
  });

  it('ticks one item for that day only; it stacks under the routine in the day’s pile', async () => {
    const { repos } = await morning();
    await userEvent.click(
      within(routineCard(yesterday())).getByRole('button', { name: 'Done: Make bed' }),
    );
    await waitFor(() => {
      expect(
        within(routineCard(yesterday())).queryByRole('button', { name: 'Done: Make bed' }),
      ).toBeNull();
    });
    expect(
      (await repos.completions.forCardOn('c0', d('2026-12-02'))).map((r) => r.outcome),
    ).toEqual(['completed']);
    // Dec 1 is untouched.
    expect(within(routineCard(day('Tuesday, December 1'))).getAllByRole('listitem')).toHaveLength(
      2,
    );
    expect(
      await within(day('Done Yesterday · Wednesday, December 2')).findByRole('img', {
        name: 'Morning, with 1 more card',
      }),
    ).toBeInTheDocument();
  });

  it('the left of the title marks the whole routine done for that day, with one Undo', async () => {
    const { repos } = await morning();
    await userEvent.click(
      within(routineCard(yesterday())).getByRole('button', { name: 'Done: all of Morning' }),
    );
    expect(await screen.findByText('Done: all of “Morning” · Wed, Dec 2')).toBeInTheDocument();
    await waitFor(() => {
      expect(cardsIn(yesterday())).toEqual(['Walk the dog']);
    });
    expect(await repos.completions.onDate(d('2026-12-02'))).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    // Undo takes the items back one after another: wait until all of them are.
    await waitFor(async () => {
      expect(await repos.completions.onDate(d('2026-12-02'))).toHaveLength(0);
    });
    expect(cardsIn(yesterday())).toEqual(['Morning', 'Walk the dog']);
    expect(within(routineCard(yesterday())).getAllByRole('listitem')).toHaveLength(2);
  });

  it('the right of the title skips the rest of that day', async () => {
    const { repos } = await morning();
    await userEvent.click(
      within(routineCard(day('Tuesday, December 1'))).getByRole('button', {
        name: 'Skip the rest of Morning',
      }),
    );
    expect(
      await screen.findByText('Skipped the rest of “Morning” · Tue, Dec 1'),
    ).toBeInTheDocument();
    const records = await repos.completions.onDate(d('2026-12-01'));
    expect(records.map((r) => r.outcome)).toEqual(['skipped', 'skipped']);
  });
});
