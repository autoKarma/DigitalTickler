/** Selecting cards on the Cards page and the bulk actions (part 7.2b, D-135). */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createCard, localDate as d, type CardInput, type RecurrenceRule } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import CardsPage from './CardsPage';

const saturdays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [6],
  start: d('2026-11-07'),
  end: { type: 'never' },
};

// The test store's clock is Thursday, Dec 3 2026.
async function setup(cards: Partial<CardInput>[]) {
  const { store, repos } = await testStore({ firstRunDone: true });
  const saved = cards.map((input, i) => ({
    ...createCard(
      { categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...input },
      testCtx(),
    ),
    id: `c${String(i)}`,
  }));
  await repos.cards.saveMany(saved);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <CardsPage />
    </StoreProvider>,
  );
  return { store, repos };
}

const SOME = [
  { title: 'Call mom', tabId: 'someday' },
  { title: 'Book flights', tabId: 'someday' },
  { title: 'Learn pottery', categoryId: 'idea', tabId: 'someday' },
] as Partial<CardInput>[];

const bar = () => screen.getByRole('toolbar', { name: 'Selected cards' });
const action = (name: string) => within(bar()).getByRole('button', { name });

async function select(...titles: string[]) {
  await userEvent.click(screen.getByRole('button', { name: 'Select' }));
  for (const title of titles)
    await userEvent.click(screen.getByRole('checkbox', { name: new RegExp(title) }));
}

describe('selecting cards (part 7.2b)', () => {
  it('Select turns rows into checkboxes; Select all, Select none and Done', async () => {
    await setup(SOME);
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Select' }));
    // The rows are no longer links (the page's back link stays).
    expect(within(screen.getByRole('list', { name: 'Cards' })).queryAllByRole('link')).toHaveLength(
      0,
    );
    expect(screen.getAllByRole('checkbox')).toHaveLength(3);
    expect(bar()).toHaveTextContent('Tap cards to select them');
    expect(action('Move')).toBeDisabled();

    await userEvent.click(screen.getByRole('checkbox', { name: /Call mom/ }));
    expect(bar()).toHaveTextContent('1 card selected');
    expect(action('Move')).toBeEnabled();

    await userEvent.click(screen.getByRole('button', { name: 'Select all' }));
    expect(bar()).toHaveTextContent('3 cards selected');
    await userEvent.click(screen.getByRole('button', { name: 'Select none' }));
    expect(bar()).toHaveTextContent('Tap cards to select them');

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Cards' })).getAllByRole('link')).toHaveLength(
      3,
    );
  });

  it('a card filtered out of sight is no longer selected', async () => {
    await setup(SOME);
    await select('Call mom', 'Book flights');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search cards' }), 'call');
    expect(bar()).toHaveTextContent('1 card selected');
  });

  it('works on card faces in the grid too', async () => {
    const { store } = await setup(SOME);
    await store.getState().updateSettings({ cardsView: 'cards' });
    await select('Learn pottery');
    expect(bar()).toHaveTextContent('1 card selected');
  });
});

describe('bulk actions (part 7.2b)', () => {
  it('moves the selected cards to a folder, with Undo', async () => {
    const { store, repos } = await setup(SOME);
    await select('Call mom', 'Learn pottery');
    await userEvent.click(action('Move'));
    const menu = screen.getByRole('dialog', { name: 'Move 2 cards to…' });
    await userEvent.click(within(menu).getByRole('button', { name: /Saturday/ }));
    await waitFor(() => {
      expect(store.getState().toast?.message).toBe('Moved 2 cards to Saturday.');
    });
    expect((await repos.cards.get('c0'))?.dueDate).toBe('2026-12-05');
    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    store.getState().toast?.onAction?.();
    await waitFor(async () => {
      expect((await repos.cards.get('c0'))?.tabId).toBe('someday');
    });
  });

  it('asks before pausing repeating cards; Don’t move leaves one where it is', async () => {
    const { store } = await setup([
      {
        title: 'Water plants',
        categoryId: 'recurring',
        recurrence: saturdays,
        dueDate: d('2026-12-05'),
      },
    ]);
    await select('Water plants');
    await userEvent.click(action('Move'));
    await userEvent.click(screen.getByRole('button', { name: /Someday/ }));
    const ask = screen.getByRole('dialog', { name: 'Pause “Water plants”?' });
    expect(ask).toHaveTextContent(
      'It repeats. Moving it to Someday pauses it, and its metrics, until you move it to a day.',
    );
    await userEvent.click(within(ask).getByRole('button', { name: 'Don’t move' }));
    await waitFor(() => {
      expect(store.getState().toast?.message).toBe(
        'No cards moved. 1 repeating card stays on its schedule.',
      );
    });
    expect(store.getState().toast?.actionLabel).toBeUndefined();
  });

  it('pauses repeating cards card by card, or all the rest at once (D-136)', async () => {
    const { store, repos } = await setup([
      { title: 'Stretch', categoryId: 'daily', filedOn: d('2026-12-01') },
      {
        title: 'Water plants',
        categoryId: 'recurring',
        recurrence: saturdays,
        dueDate: d('2026-12-05'),
      },
      {
        title: 'Mow lawn',
        categoryId: 'recurring',
        recurrence: saturdays,
        dueDate: d('2026-12-05'),
      },
      { title: 'Call mom', tabId: 'someday' },
    ]);
    await select('Stretch', 'Water plants', 'Mow lawn', 'Call mom');
    await userEvent.click(action('Move'));
    await userEvent.click(screen.getByRole('button', { name: /Saturday/ }));
    let ask = screen.getByRole('dialog', { name: 'Pause “Stretch”?' });
    expect(ask).toHaveTextContent('Moving it to Saturday pauses it, and its metrics, until then.');
    expect(ask).toHaveTextContent('Repeating card 1 of 3');
    await userEvent.click(within(ask).getByRole('button', { name: 'Don’t move' }));
    ask = screen.getByRole('dialog', { name: 'Pause “Water plants”?' });
    await userEvent.click(
      within(ask).getByRole('checkbox', { name: /Do this for the rest \(1 more card\)/ }),
    );
    await userEvent.click(within(ask).getByRole('button', { name: 'Pause' }));
    await waitFor(() => {
      expect(store.getState().toast?.message).toBe(
        'Moved 3 cards to Saturday (2 paused). 1 repeating card stays on its schedule.',
      );
    });
    expect(await repos.cards.get('c2')).toMatchObject({
      dueDate: '2026-12-05',
      pauses: [{ from: '2026-12-03', until: '2026-12-05' }],
    });
    expect((await repos.cards.get('c0'))?.pauses).toEqual([]);
    // The row shows the pause.
    expect(screen.getByRole('link', { name: /Mow lawn.*Paused,/ })).toBeInTheDocument();
  });

  it('archives, then restores once only archived cards are selected', async () => {
    const { store, repos } = await setup(SOME);
    await select('Book flights');
    await userEvent.click(action('Archive'));
    await waitFor(() => {
      expect(store.getState().toast?.message).toBe('Archived 1 card.');
    });
    expect((await repos.cards.get('c1'))?.status).toBe('archived');
    expect(screen.queryByText('Book flights')).not.toBeInTheDocument();

    store.setState({ toast: null });
    await userEvent.click(screen.getByRole('button', { name: /^Status/ }));
    await userEvent.click(screen.getByLabelText('Archived'));
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'Status' })).getByRole('button', { name: 'Done' }),
    );
    await select('Book flights');
    await userEvent.click(action('Restore'));
    await waitFor(() => {
      expect(store.getState().toast?.message).toBe('Restored 1 card.');
    });
    expect((await repos.cards.get('c1'))?.status).toBe('active');
  });

  it('deletes the selected cards, and Undo brings them back', async () => {
    const { store, repos } = await setup(SOME);
    await select('Call mom', 'Book flights');
    await userEvent.click(action('Delete'));
    await waitFor(() => {
      expect(store.getState().toast?.message).toBe('Deleted 2 cards.');
    });
    expect(await repos.cards.get('c0')).toBeUndefined();
    store.getState().toast?.onAction?.();
    await waitFor(async () => {
      expect(await repos.cards.get('c0')).toBeDefined();
    });
  });

  it('changes the type of the selected cards', async () => {
    const { store, repos } = await setup(SOME);
    await select('Call mom', 'Book flights');
    await userEvent.click(action('Change type'));
    const sheet = screen.getByRole('dialog', { name: 'Change 2 cards to…' });
    await userEvent.click(within(sheet).getByRole('radio', { name: 'Idea' }));
    await waitFor(() => {
      expect(store.getState().toast?.message).toBe('Changed 2 cards to Idea.');
    });
    expect((await repos.cards.get('c1'))?.categoryId).toBe('idea');
  });

  it('to Recurring: one schedule for all, after asking about cards that have one', async () => {
    const { store, repos } = await setup([
      { title: 'Call mom', tabId: 'someday' },
      {
        title: 'Water plants',
        categoryId: 'recurring',
        recurrence: saturdays,
        dueDate: d('2026-12-05'),
      },
      {
        title: 'Mow lawn',
        categoryId: 'recurring',
        recurrence: saturdays,
        dueDate: d('2026-12-05'),
      },
    ]);
    await select('Call mom', 'Water plants', 'Mow lawn');
    await userEvent.click(action('Change type'));
    await userEvent.click(screen.getByRole('radio', { name: 'Recurring' }));
    const sheet = screen.getByRole('dialog', { name: 'How often should they repeat?' });
    const apply = within(sheet).getByRole('button', { name: 'Change type' });
    expect(apply).toBeDisabled();
    await userEvent.selectOptions(
      within(sheet).getByRole('combobox', { name: 'Repeats' }),
      'daily',
    );
    await userEvent.click(apply);

    const ask = screen.getByRole('dialog', { name: '2 of these 3 cards already have a schedule' });
    expect(ask).toHaveTextContent('The new schedule is “Daily”.');
    await userEvent.click(within(ask).getByRole('button', { name: /Let me decide for each/ }));

    let one = screen.getByRole('dialog', { name: '“Water plants” already has a schedule' });
    expect(one).toHaveTextContent('Card 1 of 2');
    expect(one).toHaveTextContent('NowWeekly on Sat');
    await userEvent.click(within(one).getByRole('button', { name: 'Keep' }));
    one = screen.getByRole('dialog', { name: '“Mow lawn” already has a schedule' });
    expect(within(one).queryByRole('checkbox')).not.toBeInTheDocument();
    await userEvent.click(within(one).getByRole('button', { name: 'Replace' }));

    await waitFor(() => {
      expect(store.getState().toast?.message).toBe('Changed 2 cards to Recurring.');
    });
    expect((await repos.cards.get('c0'))?.recurrence?.freq).toBe('daily');
    expect((await repos.cards.get('c1'))?.recurrence).toEqual(saturdays);
    expect((await repos.cards.get('c2'))?.recurrence?.freq).toBe('daily');
  });
});

describe('color and metrics in bulk (part 7.2d, D-141)', () => {
  it('More → Color: a chip colors the selected cards everywhere, with Undo', async () => {
    const { store, repos } = await setup(SOME);
    await select('Call mom', 'Learn pottery');
    await userEvent.click(action('More'));
    await userEvent.click(
      within(screen.getByRole('dialog', { name: 'More for 2 cards' })).getByRole('button', {
        name: /Color/,
      }),
    );
    const sheet = screen.getByRole('dialog', { name: 'Color for 2 cards' });
    // Both still have their type's color, though the types differ.
    expect(within(sheet).getByRole('radio', { name: 'Type’s color' })).toBeChecked();
    await userEvent.click(within(sheet).getByRole('radio', { name: 'Seafoam' }));
    await waitFor(() => {
      expect(store.getState().toast?.message).toBe('Changed 2 cards to Seafoam.');
    });
    expect((await repos.cards.get('c2'))?.color).toBe('#cdeee2');
    const row = screen.getByRole('link', { name: /Learn pottery/ });
    expect(row.style.getPropertyValue('--swatch-paper')).toBe('#cdeee2');
    store.getState().toast?.onAction?.();
    await waitFor(async () => {
      expect((await repos.cards.get('c2'))?.color).toBeNull();
    });
  });

  it('Color: Type’s color takes the cards’ own colors away', async () => {
    const { store, repos } = await setup([
      { title: 'Call mom', tabId: 'someday', color: '#5359b8' },
    ]);
    await select('Call mom');
    await userEvent.click(action('More'));
    await userEvent.click(screen.getByRole('button', { name: /Color/ }));
    expect(screen.getByRole('radio', { name: 'Indigo' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Type’s color' }));
    await waitFor(() => {
      expect(store.getState().toast?.message).toBe('Changed 1 card back to its type’s color.');
    });
    expect((await repos.cards.get('c0'))?.color).toBeNull();
  });

  it('More → Metrics: off for the cards that have metrics; says which have none', async () => {
    const { store, repos } = await setup(SOME);
    await select('Call mom', 'Learn pottery');
    await userEvent.click(action('More'));
    await userEvent.click(screen.getByRole('button', { name: /Metrics/ }));
    const sheet = screen.getByRole('dialog', { name: 'Metrics for 2 cards' });
    expect(within(sheet).getByRole('button', { name: /As in Settings/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(sheet).toHaveTextContent('Do what Settings says (now on).');
    await userEvent.click(within(sheet).getByRole('button', { name: /^Off/ }));
    await waitFor(() => {
      expect(store.getState().toast?.message).toBe(
        'Turned metrics off for 1 card. 1 idea or project has no metrics.',
      );
    });
    expect((await repos.cards.get('c0'))?.metrics).toEqual({ enabled: false });
  });

  it('Cancel and Escape close the sheets without changing anything', async () => {
    const { store } = await setup(SOME);
    await select('Call mom');
    await userEvent.click(action('More'));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await userEvent.click(action('More'));
    await userEvent.click(screen.getByRole('button', { name: /Metrics/ }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(bar()).toHaveTextContent('1 card selected');
    expect(store.getState().toast).toBeNull();
  });
});
