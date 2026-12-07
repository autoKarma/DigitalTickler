import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { hrefForFolder } from '@app/router';
import { StoreToast } from '@app/shell/StoreToast';
import {
  checklistItem,
  createCard,
  createCompletion,
  localDate as d,
  type CardInput,
  type RecurrenceRule,
  type Settings,
} from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import FolderPage from './FolderPage';

afterEach(() => {
  window.location.hash = '';
});

// The test store's clock is Thursday, Dec 3 2026, at noon.
const saturdays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [6],
  start: d('2026-11-07'),
  end: { type: 'never' },
};

async function setup(
  folder: string,
  cards: Partial<CardInput>[],
  settings: Partial<Settings> = {},
  before?: (repos: Awaited<ReturnType<typeof testStore>>['repos']) => Promise<void>,
) {
  const { store, repos } = await testStore({ firstRunDone: true, ...settings });
  const saved = cards.map((input, i) => ({
    ...createCard(
      {
        categoryId: 'idea',
        title: `Card ${String(i)}`,
        status: 'active',
        tabId: 'someday',
        ...input,
      },
      testCtx(),
    ),
    id: `c${String(i)}`,
    createdAt: `2026-12-01T0${String(i)}:00:00.000Z`,
  }));
  await repos.cards.saveMany(saved);
  await before?.(repos);
  await store.getState().load();
  window.location.hash = hrefForFolder(folder);
  render(
    <StoreProvider store={store}>
      <FolderPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos };
}

const grid = (name = 'Someday') => screen.getByRole('list', { name: `Cards behind ${name}` });
const titles = (name?: string) =>
  within(grid(name))
    .queryAllByRole('article')
    .map((card) => within(card).getByRole('heading').textContent);

describe('FolderPage: a folder opened from the card box (part 6.4)', () => {
  it('shows the folder’s cards as card faces, in table order', async () => {
    await setup('someday', [
      { title: 'Learn piano' },
      { title: 'Kitchen remodel', categoryId: 'project' },
      { title: 'Next month', categoryId: 'oneTime', tabId: 'nextMonth' },
    ]);
    expect(screen.getByRole('heading', { level: 1, name: 'Someday' })).toBeVisible();
    expect(titles()).toEqual(['Kitchen remodel', 'Learn piano']);
  });

  it('says so when the folder is empty, and when it isn’t in the box', async () => {
    await setup('nextWeek', []);
    expect(screen.getByText('No cards behind Next week.')).toBeVisible();
  });

  it('says so for a folder that isn’t in the box', async () => {
    await setup('nowhere', []);
    expect(screen.getByText('This folder isn’t in your card box.')).toBeVisible();
  });

  it('completes an idea from its left half: it leaves the folder for today’s done pile, with Undo', async () => {
    const { store, repos } = await setup('someday', [{ title: 'Learn piano' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Learn piano' }));
    expect(await screen.findByText('Done: “Learn piano”')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('No cards behind Someday.')).toBeVisible();
    });
    expect((await repos.cards.get('c0'))?.status).toBe('done');
    expect(store.getState().table).toMatchObject({ done: ['c0'], gaps: [] });

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('heading', { name: 'Learn piano' })).toBeVisible();
    expect((await repos.cards.get('c0'))?.status).toBe('active');
  });

  it('completes a repeating card in Saturday as Saturday’s, and it moves to the next Saturday', async () => {
    const { repos } = await setup('sat', [
      {
        title: 'Water plants',
        categoryId: 'recurring',
        recurrence: saturdays,
        tabId: null,
        dueDate: d('2026-12-05'),
      },
    ]);
    expect(titles('Saturday')).toEqual(['Water plants']);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Water plants' }));
    await waitFor(() => {
      expect(screen.getByText('No cards behind Saturday.')).toBeVisible();
    });
    expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-12');
    expect((await repos.completions.forCard('c0')).map((r) => r.date)).toEqual(['2026-12-05']);
  });

  const waterSaturday = {
    title: 'Water plants',
    categoryId: 'recurring',
    recurrence: saturdays,
    tabId: null,
    dueDate: d('2026-12-05'),
  } as const;

  it('pulls a repeating card to an earlier day from its right half, with no skip, and Undo (D-102)', async () => {
    const { repos } = await setup('sat', [waterSaturday]);
    await userEvent.click(screen.getByRole('button', { name: 'Move: Water plants' }));
    const menu = await screen.findByRole('dialog', { name: 'Pull “Water plants” to…' });
    expect(within(menu).getByText('Tap an earlier day.')).toBeVisible();
    // Only the days before Saturday, today first; no date to pick.
    const offered = within(menu)
      .getAllByRole('button')
      .map((b) => b.textContent);
    expect(offered).toEqual(['Thursday', 'Friday', 'Cancel']);

    await userEvent.click(within(menu).getByRole('button', { name: /Friday/ }));
    expect(await screen.findByText('Pulled “Water plants” → Friday')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText('No cards behind Saturday.')).toBeVisible();
    });
    expect(await repos.cards.get('c0')).toMatchObject({
      dueDate: '2026-12-04',
      pulledFrom: '2026-12-05',
    });
    expect(await repos.completions.forCard('c0')).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await screen.findByRole('heading', { name: 'Water plants' })).toBeVisible();
    expect(await repos.cards.get('c0')).toMatchObject({ dueDate: '2026-12-05', pulledFrom: null });
  });

  it('shows a pulled card with a “From Sat” tag, and done there it counts as Saturday’s', async () => {
    const { repos } = await setup('fri', [
      { ...waterSaturday, dueDate: d('2026-12-04'), pulledFrom: d('2026-12-05') },
    ]);
    const card = within(grid('Friday')).getByRole('article');
    expect(within(card).getByText('From Sat')).toHaveAttribute('aria-hidden', 'true');
    expect(within(card).getByText('Pulled from Saturday')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done: Water plants' }));
    await waitFor(() => {
      expect(screen.getByText('No cards behind Friday.')).toBeVisible();
    });
    expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-12');
    expect((await repos.completions.forCard('c0')).map((r) => r.date)).toEqual(['2026-12-05']);
  });

  it('moves a card to another folder from its right half, with no skip, and Undo', async () => {
    const { repos, store } = await setup('someday', [{ title: 'Learn piano' }]);
    await userEvent.click(screen.getByRole('button', { name: 'Move: Learn piano' }));
    const menu = await screen.findByRole('dialog', { name: 'Move “Learn piano” to…' });
    // Today is offered too.
    await userEvent.click(within(menu).getByRole('button', { name: /Next week/ }));
    expect(await screen.findByText('Moved “Learn piano” → Next week')).toBeInTheDocument();
    expect((await repos.cards.get('c0'))?.tabId).toBe('nextWeek');
    expect(await repos.completions.forCard('c0')).toEqual([]);
    expect(store.getState().table.skipped).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect((await repos.cards.get('c0'))?.tabId).toBe('someday');
    });
  });

  it('shows a project’s subtasks, and ticks one', async () => {
    const ctx = testCtx();
    const { store } = await setup('someday', [
      {
        title: 'Kitchen remodel',
        categoryId: 'project',
        details: [checklistItem('Pick tiles', ctx)],
      },
    ]);
    // The store makes the subtask cards when the project is saved.
    const project = store.getState().cards.find((c) => c.id === 'c0');
    if (!project) throw new Error('no project');
    await store.getState().saveEdits(project);
    const box = await screen.findByRole('checkbox', { name: /Pick tiles/ });
    await userEvent.click(box);
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: /Pick tiles/ })).toBeChecked();
    });
  });

  it('switches to a compact list and remembers it', async () => {
    const { repos } = await setup('someday', [
      { title: 'Learn piano' },
      { title: 'Kitchen remodel', categoryId: 'project' },
    ]);
    const switcher = screen.getByRole('group', { name: 'Show cards as' });
    expect(within(switcher).getByRole('button', { name: 'Cards' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(within(switcher).getByRole('button', { name: 'List' }));
    const list = await screen.findByRole('list', { name: 'Cards' });
    const links = within(list).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual(['Kitchen remodelProject', 'Learn pianoIdea']);
    expect(links[1]).toHaveAttribute('href', '#/card/c0');
    expect((await repos.settings.get()).folderView).toBe('list');
  });

  it('opens in the list when that was chosen before', async () => {
    await setup('someday', [{ title: 'Learn piano' }], { folderView: 'list' });
    expect(screen.getByRole('link', { name: /Learn piano/ })).toBeVisible();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
  });
});

describe('paused cards in a folder (part 7.2c, D-139)', () => {
  it('shows a pause tag, and a move re-pauses it or brings it back on Today', async () => {
    const { repos } = await setup('someday', [
      {
        title: 'Stretch',
        categoryId: 'daily',
        filedOn: d('2026-11-01'),
        pauses: [{ from: d('2026-12-01'), until: null }],
      },
      {
        title: 'Water plants',
        categoryId: 'recurring',
        recurrence: saturdays,
        pauses: [{ from: d('2026-12-01'), until: null }],
      },
    ]);
    expect(titles()).toEqual(['Stretch', 'Water plants']);
    const stretch = within(grid()).getByRole('article', { name: /Stretch/ });
    expect(within(stretch).getByText('Paused')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Move: Water plants' }));
    const menu = await screen.findByRole('dialog', { name: 'Move “Water plants” to…' });
    await userEvent.click(within(menu).getByRole('button', { name: 'File in Saturday' }));
    expect(await screen.findByText('Paused “Water plants” till Sat')).toBeInTheDocument();
    expect(await repos.cards.get('c1')).toMatchObject({
      dueDate: '2026-12-05',
      pauses: [{ from: '2026-12-01', until: '2026-12-05' }],
    });

    await userEvent.click(screen.getByRole('button', { name: 'Move: Stretch' }));
    const again = await screen.findByRole('dialog', { name: 'Move “Stretch” to…' });
    await userEvent.click(within(again).getByRole('button', { name: 'File in Thursday' }));
    expect(await screen.findByText('“Stretch” is back on its schedule')).toBeInTheDocument();
    expect(await repos.cards.get('c0')).toMatchObject({
      tabId: null,
      pauses: [{ from: '2026-12-01', until: '2026-12-03' }],
    });
  });
});

describe('FolderPage in Daily / Weekly / Monthly (D-175)', () => {
  const broad = { mode: 'broad' } as const;
  const weeklyCard = (title: string) =>
    ({ title, categoryId: 'recurring', tabId: 'weekly', recurrence: null, dueDate: null }) as const;
  const doneOn =
    (cardId: string, date: string) =>
    async (repos: Parameters<NonNullable<Parameters<typeof setup>[3]>>[0]) => {
      await repos.completions.save(
        createCompletion({ cardId, date: d(date), outcome: 'completed' }, testCtx()),
      );
    };

  it('shows a card done this week a shade darker, tagged, at the bottom', async () => {
    // Done on Monday Nov 30, in the week that started Sunday Nov 29.
    await setup(
      'weekly',
      [weeklyCard('Water plants'), weeklyCard('Dust shelves')],
      broad,
      doneOn('c0', '2026-11-30'),
    );
    expect(titles('Weekly')).toEqual(['Dust shelves', 'Water plants']);
    const done = screen.getByRole('article', { name: 'Water plants' });
    expect(within(done).getByText('Done this week')).toBeVisible();
    expect(done).toHaveAttribute('data-done', 'true');
    const todo = screen.getByRole('article', { name: 'Dust shelves' });
    expect(within(todo).queryByText('Done this week')).not.toBeInTheDocument();
    expect(todo).not.toHaveAttribute('data-done');
  });

  it('a card done last week is back to normal', async () => {
    await setup('weekly', [weeklyCard('Water plants')], broad, doneOn('c0', '2026-11-27'));
    expect(screen.getByRole('article', { name: 'Water plants' })).not.toHaveAttribute('data-done');
  });

  it('says "Done this month" behind Monthly, and in the list too', async () => {
    await setup(
      'monthly',
      [{ ...weeklyCard('Clean the fridge'), tabId: 'monthly' }],
      { ...broad, folderView: 'list' },
      doneOn('c0', '2026-12-01'),
    );
    expect(screen.getByRole('link', { name: /Clean the fridge/ })).toHaveTextContent(
      '✓ Done this month',
    );
  });

  it('Do it today brings the card to Today, with Undo', async () => {
    const { repos } = await setup('weekly', [weeklyCard('Water plants')], broad);
    await userEvent.click(screen.getByRole('button', { name: 'Move: Water plants' }));
    const menu = await screen.findByRole('dialog', { name: 'Move “Water plants” to…' });
    expect(within(menu).getByText('Do it today, or tap a folder to move it there.')).toBeVisible();
    expect(
      within(menu)
        .getAllByRole('button')
        .map((b) => b.textContent),
    ).toEqual(['Daily', 'Monthly', 'Do it today', 'Cancel']);
    await userEvent.click(within(menu).getByRole('button', { name: 'Do it today' }));
    expect(await screen.findByText('Doing “Water plants” today')).toBeInTheDocument();
    expect(await repos.cards.get('c0')).toMatchObject({ dueDate: '2026-12-03', tabId: 'weekly' });
    expect(await repos.completions.forCard('c0')).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect((await repos.cards.get('c0'))?.dueDate).toBeNull();
    });
  });

  it('the Daily folder in the menu does it today too; Monthly moves it there', async () => {
    const { repos } = await setup(
      'weekly',
      [weeklyCard('Water plants'), weeklyCard('Dust shelves')],
      broad,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Move: Water plants' }));
    let menu = await screen.findByRole('dialog', { name: 'Move “Water plants” to…' });
    await userEvent.click(within(menu).getByRole('button', { name: /Daily/ }));
    expect(await screen.findByText('Doing “Water plants” today')).toBeInTheDocument();
    expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-03');

    await userEvent.click(screen.getByRole('button', { name: 'Move: Dust shelves' }));
    menu = await screen.findByRole('dialog', { name: 'Move “Dust shelves” to…' });
    await userEvent.click(within(menu).getByRole('button', { name: /Monthly/ }));
    expect(await screen.findByText('Moved “Dust shelves” → Monthly')).toBeInTheDocument();
    expect(await repos.cards.get('c1')).toMatchObject({ tabId: 'monthly', dueDate: null });
  });
});
