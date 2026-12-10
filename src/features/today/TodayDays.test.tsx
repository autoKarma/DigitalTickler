import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import {
  checklistItem,
  createCard,
  createCompletion,
  localDate as d,
  type CardInput,
  type CompletionRecord,
} from '@domain/model';
import { StoreToast } from '@app/shell/StoreToast';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import { dayTitle, setDayOffset } from './dayPager';
import TodayPage from './TodayPage';

// Swiping between days, with the ‹ › buttons (13.5, D-198, D-200). The test store's clock
// is Thursday, Dec 3 2026, at noon.
const TODAY = d('2026-12-03');

afterEach(() => {
  setDayOffset(0);
  window.location.hash = '';
});

async function setup(cards: Partial<CardInput>[], records: CompletionRecord[] = []) {
  const { store, repos } = await testStore({ firstRunDone: true });
  const saved = cards.map((input, i) => ({
    ...createCard(
      { categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...input },
      testCtx(),
    ),
    id: `c${String(i)}`,
    createdAt: `2026-12-01T0${String(i)}:00:00.000Z`,
  }));
  for (const card of saved) await repos.cards.save(card);
  await repos.completions.saveMany(records);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <TodayPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store };
}

const heading = () => screen.getByRole('heading', { level: 1 });
const previous = () => screen.getByRole('button', { name: /^Previous day/ });
const next = () => screen.getByRole('button', { name: /^Next day/ });

function mark(cardId: string, date: string, outcome: 'completed' | 'skipped', at: string) {
  return createCompletion(
    { cardId, date: d(date), outcome },
    { newId: () => `${cardId}-${at}`, clock: { now: () => new Date(at) } },
  );
}

describe('dayTitle', () => {
  it('names the days near today, and the weekday further off', () => {
    expect(dayTitle(0, TODAY, 'en-US')).toBe('Today');
    expect(dayTitle(-1, d('2026-12-02'), 'en-US')).toBe('Yesterday');
    expect(dayTitle(1, d('2026-12-04'), 'en-US')).toBe('Tomorrow');
    expect(dayTitle(2, d('2026-12-05'), 'en-US')).toBe('Saturday');
    expect(dayTitle(-7, d('2026-11-26'), 'en-US')).toBe('Last Thursday');
    expect(dayTitle(7, d('2026-12-10'), 'en-US')).toBe('Next Thursday');
  });
});

describe('Today, the days before and after (13.5)', () => {
  it('› shows tomorrow’s cards, without daily cards; Today comes back', async () => {
    const user = userEvent.setup();
    await setup([
      { title: 'Call mom', dueDate: TODAY },
      { title: 'Dentist', dueDate: d('2026-12-04') },
      { title: 'Water plants', categoryId: 'daily', filedOn: d('2026-12-01') },
    ]);
    expect(next()).toHaveAccessibleName('Next day: Tomorrow');
    await user.click(next());
    expect(heading()).toHaveTextContent('Tomorrow');
    expect(screen.getByText('Friday, December 4')).toBeVisible();
    const list = screen.getByRole('list', { name: 'Cards on this day' });
    expect(
      within(list)
        .getAllByRole('article')
        .map((a) => within(a).getByRole('heading').textContent),
    ).toEqual(['Dentist']);
    // It can be finished ahead (13.6); it can't be skipped from here.
    expect(within(list).getByRole('button', { name: 'Done: Dentist' })).toBeEnabled();
    expect(within(list).getByRole('button', { name: 'Skip: Dentist' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(heading()).toHaveTextContent('Today');
    expect(screen.getByRole('list', { name: 'Today’s cards' })).toBeVisible();
  });

  it('says so when nothing comes up on a day', async () => {
    const user = userEvent.setup();
    await setup([{ title: 'Call mom', dueDate: TODAY }]);
    await user.click(next());
    expect(screen.getByText('Nothing comes up on this day.')).toBeVisible();
  });

  it('‹ shows what was done, skipped and left unmarked yesterday', async () => {
    const user = userEvent.setup();
    await setup(
      [
        { title: 'Water plants', categoryId: 'daily', filedOn: d('2026-11-20') },
        { title: 'Make bed', categoryId: 'daily', filedOn: d('2026-11-20') },
        { title: 'Stretch', categoryId: 'daily', filedOn: d('2026-11-20') },
        {
          title: 'Pay rent',
          status: 'done',
          dueDate: d('2026-12-02'),
          doneAt: '2026-12-02T09:00:00.000Z',
        },
      ],
      // The cards' ids are c0 to c3, in the order given.
      [
        mark('c0', '2026-12-02', 'completed', '2026-12-02T08:00:00Z'),
        mark('c3', '2026-12-02', 'completed', '2026-12-02T09:00:00Z'),
        mark('c1', '2026-12-02', 'skipped', '2026-12-02T10:00:00Z'),
      ],
    );
    expect(previous()).toHaveAccessibleName('Previous day: Yesterday');
    await user.click(previous());
    expect(heading()).toHaveTextContent('Yesterday');
    const names = (section: string) =>
      within(screen.getByRole('region', { name: section }))
        .queryAllByRole('button')
        .map((b) => b.getAttribute('aria-label'));
    expect(names('Done')).toEqual(['Water plants', 'Pay rent']);
    expect(names('Skipped')).toEqual(['Make bed']);
    expect(names('Not marked')).toEqual(['Stretch']);
    // Tapping a card offers a new mark (13.7), and Open card opens it.
    await user.click(screen.getByRole('button', { name: 'Pay rent' }));
    await user.click(screen.getByRole('button', { name: 'Open card' }));
    expect(window.location.hash).toBe('#/card/c3');
  });

  it('goes a week back and a week ahead, no further', async () => {
    const user = userEvent.setup();
    await setup([]);
    for (let i = 0; i < 7; i += 1) await user.click(next());
    expect(heading()).toHaveTextContent('Next Thursday');
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Today' }));
    for (let i = 0; i < 7; i += 1) await user.click(previous());
    expect(heading()).toHaveTextContent('Last Thursday');
    expect(screen.getByText('Thursday, November 26')).toBeVisible();
    expect(previous()).toBeDisabled();
  });

  it('keeps the day shown when the screen opens again (a card opened and closed)', async () => {
    const user = userEvent.setup();
    await setup([]);
    await user.click(next());
    setDayOffset(2);
    expect(await screen.findByRole('heading', { level: 1, name: 'Saturday' })).toBeVisible();
  });
});

const weekly = {
  freq: 'weekly' as const,
  interval: 1,
  byWeekday: [4 as const],
  start: d('2026-11-05'),
  end: { type: 'never' as const },
};

describe('Finishing a card from a day ahead (13.6, D-201)', () => {
  it('a one-time card is done today: it goes onto today’s done pile, with Undo', async () => {
    const user = userEvent.setup();
    const { store } = await setup([{ title: 'Dentist', dueDate: d('2026-12-04') }]);
    await user.click(next());
    await user.click(screen.getByRole('button', { name: 'Done: Dentist' }));
    expect(await screen.findByText('Done today: “Dentist”')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Follow up' })).toBeInTheDocument();
    expect(await screen.findByText('Nothing comes up on this day.')).toBeVisible();
    const card = store.getState().cards.find((c) => c.title === 'Dentist');
    expect(card?.status).toBe('done');
    expect(store.getState().todayRecords.map((r) => [r.date, r.outcome])).toEqual([
      [TODAY, 'completed'],
    ]);
    // Back on Today, it is on the done pile.
    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(
      within(screen.getByRole('region', { name: 'Done today' })).getByRole('img', {
        name: 'Dentist',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^1 done: show/ })).toBeInTheDocument();
    // Undo puts it back on its day.
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await user.click(next());
    expect(await screen.findByRole('button', { name: 'Done: Dentist' })).toBeEnabled();
  });

  it('a recurring card counts on that day’s occurrence and moves on to the next', async () => {
    const user = userEvent.setup();
    const { store } = await setup([
      { title: 'Laundry', categoryId: 'recurring', recurrence: weekly, dueDate: d('2026-12-10') },
    ]);
    for (let i = 0; i < 7; i += 1) await user.click(next());
    await user.click(screen.getByRole('button', { name: 'Done: Laundry' }));
    expect(await screen.findByText('Done today: “Laundry”')).toBeInTheDocument();
    // No follow-up for a repeating card.
    expect(screen.queryByRole('button', { name: 'Follow up' })).toBeNull();
    const card = store.getState().cards.find((c) => c.title === 'Laundry');
    expect(card?.dueDate).toBe('2026-12-17');
  });

  it('not a later occurrence while the one before is still to do, nor an idea', async () => {
    const user = userEvent.setup();
    await setup([
      { title: 'Laundry', categoryId: 'recurring', recurrence: weekly, dueDate: TODAY },
      { title: 'Learn piano', categoryId: 'idea', dueDate: d('2026-12-10') },
    ]);
    for (let i = 0; i < 7; i += 1) await user.click(next());
    expect(screen.getByRole('button', { name: 'Done: Laundry' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Done: Learn piano' })).toBeDisabled();
  });
});

describe('A project on a day ahead (D-202)', () => {
  /** A project due tomorrow with two subtasks; the store makes their cards. */
  async function project() {
    const ctx = testCtx();
    const user = userEvent.setup();
    const { store } = await setup([
      {
        title: 'Paint the hall',
        categoryId: 'project',
        dueDate: d('2026-12-04'),
        details: [checklistItem('Buy paint', ctx), checklistItem('Tape the edges', ctx)],
      },
    ]);
    const hall = store.getState().cards.find((c) => c.id === 'c0');
    if (!hall) throw new Error('no project');
    await store.getState().saveEdits(hall);
    await user.click(next());
    return { store, user };
  }

  it('shows its subtask lines, and ticks one', async () => {
    const { user } = await project();
    const box = await screen.findByRole('checkbox', { name: /Buy paint/ });
    await user.click(box);
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: /Buy paint/ })).toBeChecked();
    });
  });

  it('schedules a subtask from its line', async () => {
    const { store, user } = await project();
    await user.click(await screen.findByRole('button', { name: 'Schedule “Tape the edges”' }));
    await user.click(await screen.findByRole('button', { name: 'File in Next week' }));
    await waitFor(() => {
      const tape = store.getState().cards.find((c) => c.title.endsWith('Tape the edges'));
      expect(tape?.tabId).toBe('nextWeek');
    });
  });

  it('moves it to another folder, with Undo', async () => {
    const { store, user } = await project();
    await user.click(screen.getByRole('button', { name: 'Move: Paint the hall' }));
    await user.click(await screen.findByRole('button', { name: 'File in Next week' }));
    expect(await screen.findByText('Moved “Paint the hall” → Next week')).toBeInTheDocument();
    expect(store.getState().cards.find((c) => c.id === 'c0')?.tabId).toBe('nextWeek');
    expect(await screen.findByText('Nothing comes up on this day.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('button', { name: 'Done: Paint the hall' })).toBeEnabled();
  });

  it('finishes it today, onto today’s done pile', async () => {
    const { store, user } = await project();
    await user.click(screen.getByRole('button', { name: 'Done: Paint the hall' }));
    expect(await screen.findByText('Done today: “Paint the hall”')).toBeInTheDocument();
    expect(store.getState().cards.find((c) => c.id === 'c0')?.status).toBe('done');
  });
});

describe('Changing a past day (13.7, D-203)', () => {
  const names = (section: string) =>
    within(screen.getByRole('region', { name: section }))
      .queryAllByRole('button')
      .map((b) => b.getAttribute('aria-label'));
  const choice = (name: RegExp) => screen.getByRole('button', { name });

  it('marks a daily card done, skipped, then clears it, each with Undo', async () => {
    const user = userEvent.setup();
    const { store } = await setup([
      { title: 'Stretch', categoryId: 'daily', filedOn: d('2026-11-20') },
    ]);
    await user.click(previous());
    await user.click(screen.getByRole('button', { name: 'Stretch' }));
    const sheet = screen.getByRole('dialog', { name: '“Stretch”' });
    expect(sheet).toHaveTextContent('Wednesday, December 2 · Not marked');
    expect(within(sheet).queryByRole('button', { name: /^Clear mark/ })).toBeNull();
    await user.click(choice(/^Mark done/));
    expect(await screen.findByText('Done: “Stretch” · Wed, Dec 2')).toBeInTheDocument();
    expect(names('Done')).toEqual(['Stretch']);

    await user.click(screen.getByRole('button', { name: 'Stretch' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('· Done');
    await user.click(choice(/^Mark skipped/));
    expect(await screen.findByText('Skipped “Stretch” · Wed, Dec 2')).toBeInTheDocument();
    expect(names('Skipped')).toEqual(['Stretch']);

    await user.click(screen.getByRole('button', { name: 'Stretch' }));
    await user.click(choice(/^Clear mark/));
    expect(await screen.findByText('Cleared “Stretch” · Wed, Dec 2')).toBeInTheDocument();
    expect(names('Not marked')).toEqual(['Stretch']);
    expect(store.getState().pastRecords).toEqual([]);

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(names('Skipped')).toEqual(['Stretch']);
    });
  });

  it('a one-time card no longer done goes back on today’s table', async () => {
    const user = userEvent.setup();
    const { store } = await setup(
      [
        {
          title: 'Pay rent',
          status: 'done',
          dueDate: d('2026-12-02'),
          doneAt: '2026-12-02T09:00:00.000Z',
        },
      ],
      [mark('c0', '2026-12-02', 'completed', '2026-12-02T09:00:00Z')],
    );
    await user.click(previous());
    await user.click(screen.getByRole('button', { name: 'Pay rent' }));
    expect(choice(/^Clear mark/)).toHaveAccessibleName(/back on today’s table/);
    await user.click(choice(/^Clear mark/));
    expect(await screen.findByText('“Pay rent” is back on Today')).toBeInTheDocument();
    expect(store.getState().cards[0]?.status).toBe('active');
    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(await screen.findByRole('heading', { name: 'Pay rent' })).toBeInTheDocument();
  });

  it('skips a one-time card to a new day with the folder menu', async () => {
    const user = userEvent.setup();
    const { store } = await setup([{ title: 'Call bank', dueDate: d('2026-12-02') }]);
    await user.click(previous());
    expect(names('Not marked')).toEqual(['Call bank']);
    await user.click(screen.getByRole('button', { name: 'Call bank' }));
    await user.click(choice(/^Mark skipped/));
    const menu = await screen.findByRole('dialog', { name: /Skip “Call bank”/ });
    const [saturday] = within(menu).getAllByRole('button', { name: /Sat/ });
    if (!saturday) throw new Error('no Saturday');
    await user.click(saturday);
    expect(await screen.findByText(/^Skipped “Call bank” → /)).toBeInTheDocument();
    expect(store.getState().cards[0]?.dueDate).toBe('2026-12-05');
    expect(names('Skipped')).toEqual(['Call bank']);
  });

  it('a project or idea still just opens', async () => {
    const user = userEvent.setup();
    await setup(
      [
        {
          title: 'Hall',
          categoryId: 'project',
          status: 'done',
          dueDate: d('2026-12-02'),
          doneAt: '2026-12-02T09:00:00.000Z',
        },
      ],
      [mark('c0', '2026-12-02', 'completed', '2026-12-02T09:00:00Z')],
    );
    await user.click(previous());
    await user.click(screen.getByRole('button', { name: 'Hall' }));
    expect(window.location.hash).toBe('#/card/c0');
  });
});
