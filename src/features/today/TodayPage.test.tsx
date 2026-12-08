import {
  act,
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, localDate as d, type CardInput, type Settings } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import TodayPage from './TodayPage';

afterEach(() => {
  window.location.hash = '';
});

// The test store's clock is Thursday, Dec 3 2026, at noon.
const TODAY = d('2026-12-03');

async function setup(cards: Partial<CardInput>[], settings: Partial<Settings> = {}) {
  const { store, repos } = await testStore({ firstRunDone: true, ...settings });
  const saved = cards.map((input, i) => ({
    ...createCard(
      {
        categoryId: 'oneTime',
        title: `Card ${String(i)}`,
        status: 'active',
        dueDate: TODAY,
        ...input,
      },
      testCtx(),
    ),
    id: `c${String(i)}`,
    createdAt: `2026-12-01T0${String(i)}:00:00.000Z`,
  }));
  for (const card of saved) await repos.cards.save(card);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <TodayPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos };
}

const table = () => screen.getByRole('list', { name: 'Today’s cards' });
const slots = () => within(table()).getAllByRole('listitem');
const cardTitles = () =>
  within(table())
    .queryAllByRole('article')
    .map((card) => within(card).getByRole('heading').textContent);

describe('TodayPage (WL 8.1, 8.4, 8.5)', () => {
  it("shows today's cards in table order, and not other days' cards", async () => {
    await setup([
      { title: 'Call mom' },
      { title: 'Water plants', categoryId: 'daily', dueDate: null },
      { title: 'Tomorrow', dueDate: d('2026-12-04') },
    ]);
    expect(screen.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    expect(cardTitles()).toEqual(['Water plants', 'Call mom']);
  });

  it('groups the table into its areas, each named above its first card (D-182, D-184)', async () => {
    await setup(
      [
        { title: 'Pay rent' },
        { title: 'Stretch', categoryId: 'daily', dueDate: null, dayPart: 'evening' },
        { title: 'Make the bed', categoryId: 'daily', dueDate: null, dayPart: 'morning' },
      ],
      { dayPartNames: { morning: 'Early', afternoon: 'Midday', evening: 'Late' } },
    );
    expect(cardTitles()).toEqual(['Make the bed', 'Pay rent', 'Stretch']);
    const areas = slots().map((slot) => [
      slot.getAttribute('data-area'),
      slot.querySelector('[class*="areaLabel"]')?.textContent,
    ]);
    expect(areas).toEqual([
      ['morning', 'Early'],
      ['afternoon', 'Midday'],
      ['evening', 'Late'],
    ]);
    // The bars only come out while a card is carried.
    expect(screen.queryByTestId('area-bars')).not.toBeInTheDocument();
  });

  it('says so when nothing is on today’s tab', async () => {
    await setup([]);
    expect(screen.getByText('Nothing on today’s tab.')).toBeVisible();
  });

  it('completes a card from its left half: it leaves a gap, goes on the pile, and Undo brings it back', async () => {
    const { repos } = await setup([{ title: 'Call mom' }, { title: 'Pay rent' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Call mom' }));
    expect(await screen.findByText('Done: “Call mom”')).toBeInTheDocument();
    expect(cardTitles()).toEqual(['Pay rent']);
    expect(slots()).toHaveLength(2);
    expect(slots()[0]).toHaveAttribute('data-empty', 'true');
    const pile = screen.getByRole('region', { name: 'Done today' });
    expect(within(pile).getByRole('img', { name: 'Call mom' })).toBeInTheDocument();
    expect(within(pile).getByText('1 done')).toBeInTheDocument();
    expect((await repos.cards.get('c0'))?.status).toBe('done');

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(cardTitles()).toEqual(['Call mom', 'Pay rent']);
    });
    expect(screen.queryByRole('region', { name: 'Done today' })).not.toBeInTheDocument();
    expect((await repos.cards.get('c0'))?.status).toBe('active');
  });

  it('shows Condense after the first gap; it closes the gaps and keeps the pile', async () => {
    await setup([{ title: 'Call mom' }, { title: 'Pay rent' }]);
    expect(screen.queryByRole('button', { name: 'Condense' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done: Call mom' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Condense' }));
    await waitFor(() => {
      expect(slots()).toHaveLength(1);
    });
    expect(screen.queryByRole('button', { name: 'Condense' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Done today' })).toBeInTheDocument();
  });

  it('leaves no gap when the user turned gaps off', async () => {
    await setup([{ title: 'Call mom' }, { title: 'Pay rent' }], { autoCondense: true });
    await userEvent.click(screen.getByRole('button', { name: 'Done: Call mom' }));
    await waitFor(() => {
      expect(slots()).toHaveLength(1);
    });
    expect(screen.queryByRole('button', { name: 'Condense' })).not.toBeInTheDocument();
  });

  it('skips a daily card from its right half: the others move up, with no gap', async () => {
    const { repos } = await setup([
      { title: 'Water plants', categoryId: 'daily', dueDate: null },
      { title: 'Call mom' },
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Water plants' }));
    expect(await screen.findByText('Skipped “Water plants”')).toBeInTheDocument();
    expect(slots()).toHaveLength(1);
    expect(cardTitles()).toEqual(['Call mom']);
    expect((await repos.completions.forCard('c0')).map((r) => r.outcome)).toEqual(['skipped']);
  });

  describe('the time-of-day row in the tapped folder menu (D-186)', () => {
    it('is not there unless turned on in Settings', async () => {
      await setup([{ title: 'Call mom' }]);
      await userEvent.click(screen.getByRole('button', { name: 'Skip: Call mom' }));
      const dialog = screen.getByRole('dialog', { name: 'Skip “Call mom” to…' });
      expect(within(dialog).queryByRole('group', { name: 'Time of day' })).toBeNull();
    });

    it('moves the card to the end of the area tapped, for today, and closes the menu', async () => {
      const { store } = await setup(
        [
          { title: 'Call mom' },
          { title: 'Pay rent' },
          { title: 'Stretch', categoryId: 'daily', dueDate: null, dayPart: 'evening' },
        ],
        { dayPartChoices: true },
      );
      expect(cardTitles()).toEqual(['Call mom', 'Pay rent', 'Stretch']);
      await userEvent.click(screen.getByRole('button', { name: 'Skip: Call mom' }));
      const dialog = screen.getByRole('dialog', { name: 'Skip “Call mom” to…' });
      const row = within(dialog).getByRole('group', { name: 'Time of day' });
      expect(within(row).getByRole('radio', { name: 'Afternoon' })).toBeChecked();
      await userEvent.click(within(row).getByRole('radio', { name: 'Evening' }));
      await waitFor(() => {
        expect(cardTitles()).toEqual(['Pay rent', 'Stretch', 'Call mom']);
      });
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).toBeNull();
      });
      expect(store.getState().table.placed.c0).toMatchObject({ part: 'evening' });
    });
  });

  describe('skipping a one-time card (D-081, D-083)', () => {
    it('takes it off the table and files it in the folder tapped', async () => {
      const { repos } = await setup([{ title: 'Call mom' }, { title: 'Pay rent' }]);
      await userEvent.click(screen.getByRole('button', { name: 'Skip: Call mom' }));
      const dialog = screen.getByRole('dialog', { name: 'Skip “Call mom” to…' });
      expect(cardTitles()).toEqual(['Pay rent']);
      // Today's tab and Archive aren't offered.
      expect(
        within(dialog).queryByRole('button', { name: 'File in Thursday' }),
      ).not.toBeInTheDocument();
      expect(
        within(dialog).queryByRole('button', { name: 'File in Archive' }),
      ).not.toBeInTheDocument();
      // The next six days come first, from tomorrow, then Next week and This month.
      const folders = within(dialog)
        .getAllByRole('button', { name: /^File in / })
        .map((b) => b.textContent);
      expect(folders.slice(0, 8)).toEqual([
        'Friday',
        'Saturday',
        'Sunday',
        'Monday',
        'Tuesday',
        'Wednesday',
        'Next week',
        'This month',
      ]);
      await userEvent.click(within(dialog).getByRole('button', { name: 'File in Next week' }));
      expect(await screen.findByText('Skipped “Call mom” → Next week')).toBeInTheDocument();
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
      expect(await repos.cards.get('c0')).toMatchObject({ tabId: 'nextWeek', dueDate: null });
      expect(slots()).toHaveLength(1);
    });

    it('files it on a date', async () => {
      const { repos } = await setup([{ title: 'Call mom' }]);
      await userEvent.click(screen.getByRole('button', { name: 'Skip: Call mom' }));
      const dialog = screen.getByRole('dialog');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Pick a date…' }));
      const file = within(dialog).getByRole('button', { name: 'File' });
      expect(file).toBeDisabled();
      await userEvent.type(within(dialog).getByLabelText('Date'), '2026-12-10');
      await userEvent.click(file);
      expect(await screen.findByText(/Skipped “Call mom” → Thu, Dec 10/)).toBeInTheDocument();
      expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-10');
    });

    it('puts it back on the table, not skipped, with Keep it for today or Escape', async () => {
      const { repos } = await setup([{ title: 'Call mom' }]);
      await userEvent.click(screen.getByRole('button', { name: 'Skip: Call mom' }));
      await userEvent.click(screen.getByRole('button', { name: 'Keep it for today' }));
      expect(cardTitles()).toEqual(['Call mom']);
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
      await userEvent.click(screen.getByRole('button', { name: 'Skip: Call mom' }));
      await userEvent.keyboard('{Escape}');
      await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
      expect(cardTitles()).toEqual(['Call mom']);
      expect(await repos.completions.forCard('c0')).toEqual([]);
    });

    it('can be undone', async () => {
      const { repos } = await setup([{ title: 'Call mom' }]);
      await userEvent.click(screen.getByRole('button', { name: 'Skip: Call mom' }));
      await userEvent.click(screen.getByRole('button', { name: 'File in Next week' }));
      await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
      await waitFor(() => {
        expect(cardTitles()).toEqual(['Call mom']);
      });
      expect(await repos.completions.forCard('c0')).toEqual([]);
    });
  });

  it('tags a card pulled from Saturday; skipped, it goes back to Saturday with no skip (D-102)', async () => {
    const { repos } = await setup([
      {
        title: 'Water plants',
        categoryId: 'recurring',
        recurrence: {
          freq: 'weekly',
          interval: 1,
          byWeekday: [6],
          start: d('2026-11-07'),
          end: { type: 'never' },
        },
        pulledFrom: d('2026-12-05'),
      },
    ]);
    expect(screen.getByText('From Sat')).toBeVisible();
    expect(screen.getByText('Pulled from Saturday')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Water plants' }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Water plants' })).not.toBeInTheDocument();
    });
    expect(await repos.cards.get('c0')).toMatchObject({ dueDate: '2026-12-05', pulledFrom: null });
    expect(await repos.completions.forCard('c0')).toEqual([]);
  });

  it('shows Condense beside the heading, not above the cards', async () => {
    await setup([{ title: 'Call mom' }, { title: 'Pay rent' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Call mom' }));
    const condense = await screen.findByRole('button', { name: 'Condense' });
    const heading = screen.getByRole('heading', { level: 1, name: 'Today' });
    // Both sit in the heading row, before the table.
    expect(condense.closest('div')?.parentElement).toBe(heading.parentElement?.parentElement);
  });

  it.each([
    ['an idea', 'idea'],
    ['a project', 'project'],
  ])('moves %s from its right half, with no skip, instead of opening it', async (_, categoryId) => {
    const { repos } = await setup([{ title: 'Kitchen remodel', categoryId }]);
    expect(screen.queryByRole('button', { name: /^Skip/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Open/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Move: Kitchen remodel' }));
    expect(window.location.hash).not.toBe('#/card/c0');
    const menu = await screen.findByRole('dialog', { name: 'Move “Kitchen remodel” to…' });
    await userEvent.click(within(menu).getByRole('button', { name: 'File in Someday' }));
    expect(await screen.findByText('Moved “Kitchen remodel” → Someday')).toBeInTheDocument();
    await waitFor(async () => {
      expect((await repos.cards.get('c0'))?.tabId).toBe('someday');
    });
    expect(await repos.completions.forCard('c0')).toEqual([]);
    expect(screen.getByText('Nothing on today’s tab.')).toBeVisible();
  });

  it('keeps an idea on the table when its folder menu is closed', async () => {
    await setup([{ title: 'Learn pottery', categoryId: 'idea' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Move: Learn pottery' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Keep it for today' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(cardTitles()).toEqual(['Learn pottery']);
  });

  it('tags a project’s subtask card with the project, and the tag opens it (D-117)', async () => {
    await setup([
      { title: 'Kitchen remodel', categoryId: 'project', dueDate: null, tabId: 'someday' },
      { title: 'Kitchen remodel: Pick tiles', projectId: 'c0' },
    ]);
    expect(cardTitles()).toEqual(['Kitchen remodel: Pick tiles']);
    const tag = screen.getByRole('button', { name: 'Open the project “Kitchen remodel”' });
    expect(tag).toHaveTextContent('Kitchen remodel');
    await userEvent.click(tag);
    expect(window.location.hash).toBe('#/card/c0');
  });

  describe('a project card lists its subtasks (6.2b, D-117)', () => {
    const line = (id: string, text: string, subtaskCardId: string, checked = false) => ({
      id,
      type: 'checklist' as const,
      text,
      checked,
      subtaskCardId,
    });
    const projectSetup = () =>
      setup([
        {
          title: 'Kitchen remodel',
          categoryId: 'project',
          details: [
            line('l1', 'Pick tiles', 'c1'),
            line('l2', 'Call plumber', 'c2'),
            line('l3', 'Buy grout', 'c3', true),
          ],
        },
        { title: 'Kitchen remodel: Pick tiles', projectId: 'c0', dueDate: null },
        { title: 'Kitchen remodel: Call plumber', projectId: 'c0', dueDate: d('2026-12-05') },
        {
          title: 'Kitchen remodel: Buy grout',
          projectId: 'c0',
          dueDate: null,
          status: 'done',
          doneAt: '2026-12-02T10:00:00.000Z',
        },
      ]);

    it('shows each subtask with a box, ticked ones struck through, and where it is scheduled', async () => {
      await projectSetup();
      const list = screen.getByRole('list', { name: 'Subtasks' });
      const rows = within(list).getAllByRole('listitem');
      expect(rows.map((r) => r.textContent)).toEqual([
        'Pick tiles',
        'Call plumberSat',
        'Buy grout',
      ]);
      // Each open line ends with its schedule button: the tab once scheduled (6.3a).
      expect(
        within(list).getByRole('button', { name: 'Schedule “Call plumber”, in Saturday' }),
      ).toHaveTextContent('Sat');
      expect(within(list).getByRole('button', { name: 'Schedule “Pick tiles”' })).toBeVisible();
      expect(within(list).queryByRole('button', { name: /^Schedule “Buy grout”/ })).toBeNull();
      expect(within(list).getByRole('checkbox', { name: 'Done: Buy grout' })).toBeChecked();
      expect(rows[2]).toHaveAttribute('data-done');
      // The project's own halves are still there.
      expect(screen.getByRole('button', { name: 'Done: Kitchen remodel' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Move: Kitchen remodel' })).toBeInTheDocument();
    });

    it('ticks a subtask from its box, and its card is done', async () => {
      const { repos } = await projectSetup();
      await userEvent.click(screen.getByRole('checkbox', { name: 'Done: Pick tiles' }));
      await waitFor(async () => {
        expect((await repos.cards.get('c1'))?.status).toBe('done');
      });
      expect(screen.getByRole('checkbox', { name: 'Done: Pick tiles' })).toBeChecked();
      // A ticked line moves below the open ones (D-120).
      const order = () =>
        within(screen.getByRole('list', { name: 'Subtasks' }))
          .getAllByRole('checkbox')
          .map((box) => box.getAttribute('aria-label'));
      await waitFor(() => {
        expect(order()).toEqual(['Done: Call plumber', 'Done: Pick tiles', 'Done: Buy grout']);
      });
      // Unticking re-opens it, and it moves back up with the open ones.
      await userEvent.click(screen.getByRole('checkbox', { name: 'Done: Buy grout' }));
      await waitFor(async () => {
        expect((await repos.cards.get('c3'))?.status).toBe('active');
      });
      await waitFor(() => {
        expect(order()).toEqual(['Done: Call plumber', 'Done: Buy grout', 'Done: Pick tiles']);
      });
      // The project stays on the table.
      expect(cardTitles()).toContain('Kitchen remodel');
    });

    it('schedules a subtask from its line’s button, with Undo (6.3a)', async () => {
      const { repos } = await projectSetup();
      await userEvent.click(screen.getByRole('button', { name: 'Schedule “Pick tiles”' }));
      const menu = screen.getByRole('dialog', { name: 'Schedule “Pick tiles”' });
      // Today is offered too, first; there is nothing to send back yet.
      expect(within(menu).getAllByRole('button')[0]).toHaveAccessibleName('File in Thursday');
      expect(within(menu).queryByRole('button', { name: 'Back to the project' })).toBeNull();
      // The project stays on the table while its subtask is scheduled.
      expect(cardTitles()).toContain('Kitchen remodel');
      await userEvent.click(within(menu).getByRole('button', { name: 'File in Sunday' }));
      await waitFor(async () => {
        expect((await repos.cards.get('c1'))?.dueDate).toBe('2026-12-06');
      });
      expect(await screen.findByText('Scheduled “Pick tiles” → Sunday')).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Schedule “Pick tiles”, in Sunday' }),
      ).toHaveTextContent('Sun');

      await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
      await waitFor(async () => {
        expect((await repos.cards.get('c1'))?.dueDate).toBeNull();
      });
      expect(screen.getByRole('button', { name: 'Schedule “Pick tiles”' })).toBeVisible();
    });

    it('schedules a subtask for today: its card joins the table', async () => {
      await projectSetup();
      await userEvent.click(screen.getByRole('button', { name: 'Schedule “Pick tiles”' }));
      const menu = screen.getByRole('dialog', { name: 'Schedule “Pick tiles”' });
      await userEvent.click(within(menu).getByRole('button', { name: 'File in Thursday' }));
      expect(await screen.findByText('Scheduled “Pick tiles” → Today')).toBeInTheDocument();
      await waitFor(() => {
        expect(cardTitles()).toContain('Kitchen remodel: Pick tiles');
      });
    });

    it('sends a scheduled subtask back to the project', async () => {
      const { repos } = await projectSetup();
      await userEvent.click(
        screen.getByRole('button', { name: 'Schedule “Call plumber”, in Saturday' }),
      );
      const menu = screen.getByRole('dialog', { name: 'Schedule “Call plumber”' });
      await userEvent.click(within(menu).getByRole('button', { name: 'Back to the project' }));
      await waitFor(async () => {
        expect((await repos.cards.get('c2'))?.dueDate).toBeNull();
      });
      expect(
        await screen.findByText('“Call plumber” is back with the project'),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Schedule “Call plumber”' })).toBeVisible();
    });

    it('closes the schedule menu with Cancel, changing nothing', async () => {
      const { repos } = await projectSetup();
      await userEvent.click(screen.getByRole('button', { name: 'Schedule “Pick tiles”' }));
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      await waitFor(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      });
      expect((await repos.cards.get('c1'))?.dueDate).toBeNull();
    });

    it('opens a subtask’s card from its text', async () => {
      await projectSetup();
      await userEvent.click(screen.getByRole('button', { name: 'Open “Call plumber”' }));
      expect(window.location.hash).toBe('#/card/c2');
    });
  });

  it('edits an idea with the pencil', async () => {
    await setup([{ title: 'Learn pottery', categoryId: 'idea' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Learn pottery' }));
    expect(window.location.hash).toBe('#/card/c0');
  });

  it('completes a project from its left half', async () => {
    const { repos } = await setup([{ title: 'Kitchen remodel', categoryId: 'project' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Kitchen remodel' }));
    await waitFor(async () => {
      expect((await repos.cards.get('c0'))?.status).toBe('done');
    });
  });

  it('edits a card with the pencil', async () => {
    await setup([{ title: 'Call mom' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Call mom' }));
    expect(window.location.hash).toBe('#/card/c0');
  });

  it('ignores a second tap while the first is still being saved', async () => {
    const { repos } = await setup([{ title: 'Call mom', categoryId: 'daily', dueDate: null }]);
    const done = screen.getByRole('button', { name: 'Done: Call mom' });
    await Promise.all([userEvent.click(done), userEvent.click(done)]);
    await screen.findByText('Done: “Call mom”');
    expect(await repos.completions.forCard('c0')).toHaveLength(1);
  });
});

describe('Finished today: reviewing and putting back finished cards (D-100)', () => {
  const sheet = () => screen.getByRole('dialog', { name: 'Finished today' });

  it('shows skipped cards in a pile of their own; Undo takes them off it', async () => {
    await setup([{ title: 'Water plants', categoryId: 'daily', dueDate: null }]);
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Water plants' }));
    const pile = await screen.findByRole('region', { name: 'Skipped today' });
    expect(within(pile).getByText('1 skipped')).toBeInTheDocument();
    expect(within(pile).getByRole('img', { name: 'Water plants' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Skipped today' })).not.toBeInTheDocument();
    });
  });

  it('a tap on a pile lists what is done and skipped, newest first', async () => {
    await setup([
      { title: 'Water plants', categoryId: 'daily', dueDate: null },
      { title: 'Call mom' },
      { title: 'Pay rent' },
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Call mom' }));
    await userEvent.click(screen.getByRole('button', { name: 'Done: Pay rent' }));
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Water plants' }));
    // The skip has landed once its pile shows; only then open the sheet.
    await screen.findByRole('button', { name: '1 skipped: show what’s finished today' });
    await userEvent.click(
      screen.getByRole('button', { name: '2 done: show what’s finished today' }),
    );
    const done = within(sheet()).getByRole('region', { name: 'Done' });
    expect(
      within(done)
        .getAllByRole('img')
        .map((img) => img.getAttribute('aria-label')),
    ).toEqual(['Pay rent', 'Call mom']);
    const skipped = within(sheet()).getByRole('region', { name: 'Skipped' });
    expect(within(skipped).getByRole('img', { name: 'Water plants' })).toBeInTheDocument();
    expect(sheet()).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', { name: '2 done: show what’s finished today' }),
    ).toHaveFocus();
  });

  it('a card completed from the card box shows on the pile, and goes back to its folder (part 6.4)', async () => {
    const { store, repos } = await setup([
      { title: 'Learn piano', categoryId: 'idea', dueDate: null, tabId: 'someday' },
    ]);
    await act(async () => {
      await store.getState().completeInBox('c0');
    });
    // No gap on the table: it was never on it.
    expect(screen.queryByRole('list', { name: 'Today’s cards' })).not.toBeInTheDocument();
    await userEvent.click(
      await screen.findByRole('button', { name: '1 done: show what’s finished today' }),
    );
    await userEvent.click(
      within(sheet()).getByRole('button', { name: 'Put “Learn piano” back in Someday' }),
    );
    expect(await screen.findByText('Back in Someday: “Learn piano”')).toBeInTheDocument();
    expect(await repos.cards.get('c0')).toMatchObject({ status: 'active', tabId: 'someday' });
  });

  it('says when a section is empty, and closes with Close', async () => {
    await setup([{ title: 'Call mom' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Call mom' }));
    await userEvent.click(
      await screen.findByRole('button', { name: '1 done: show what’s finished today' }),
    );
    expect(within(sheet()).getByText('Nothing skipped today.')).toBeVisible();
    await userEvent.click(within(sheet()).getByRole('button', { name: 'Close' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('puts a completed card back on the table, with Undo', async () => {
    const { repos } = await setup([{ title: 'Call mom' }, { title: 'Pay rent' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Call mom' }));
    await userEvent.click(
      await screen.findByRole('button', { name: '1 done: show what’s finished today' }),
    );
    await userEvent.click(
      within(sheet()).getByRole('button', { name: 'Put “Call mom” back on Today' }),
    );
    expect(await screen.findByText('Back on Today: “Call mom”')).toBeInTheDocument();
    await waitFor(() => {
      expect(cardTitles()).toEqual(['Call mom', 'Pay rent']);
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.queryByRole('region', { name: 'Done today' })).not.toBeInTheDocument();
    expect((await repos.cards.get('c0'))?.status).toBe('active');
    expect(await repos.completions.forCard('c0')).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(cardTitles()).toEqual(['Pay rent']);
    });
    expect(screen.getByRole('region', { name: 'Done today' })).toBeInTheDocument();
    expect((await repos.cards.get('c0'))?.status).toBe('done');
  });

  it('puts a skipped one-time card back from the folder it went to', async () => {
    const { repos } = await setup([{ title: 'Call mom' }, { title: 'Pay rent' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Call mom' }));
    await userEvent.click(await screen.findByRole('button', { name: /Next week/ }));
    expect(await screen.findByText(/Skipped “Call mom” →/)).toBeInTheDocument();
    expect(cardTitles()).toEqual(['Pay rent']);
    await userEvent.click(
      await screen.findByRole('button', { name: '1 skipped: show what’s finished today' }),
    );
    await userEvent.click(
      within(sheet()).getByRole('button', { name: 'Put “Call mom” back on Today' }),
    );
    await waitFor(() => {
      expect(cardTitles()).toEqual(['Call mom', 'Pay rent']);
    });
    expect(await repos.cards.get('c0')).toMatchObject({ tabId: null, dueDate: TODAY });
    expect(await repos.completions.forCard('c0')).toEqual([]);
  });
});
