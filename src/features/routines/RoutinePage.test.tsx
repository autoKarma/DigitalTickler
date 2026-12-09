import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { hrefForRoutine } from '@app/router';
import { createCard, createRoutine } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import RoutinePage from './RoutinePage';

afterEach(() => {
  window.location.hash = '';
});

async function setup(titles = ['Make bed', 'Stretch', 'Vitamins'], dayPartChoices = false) {
  const { store, repos } = await testStore({ firstRunDone: true, dayPartChoices });
  const ctx = testCtx();
  const cards = titles.map((title) =>
    createCard({ categoryId: 'daily', title, status: 'active' }, ctx),
  );
  await repos.cards.saveMany(cards);
  const morning = createRoutine({ name: 'Morning', cardIds: cards.map((c) => c.id) }, ctx);
  const evening = createRoutine({ name: 'Evening' }, ctx);
  await repos.routines.save(morning);
  await repos.routines.save(evening);
  await store.getState().load();
  window.location.hash = hrefForRoutine(morning.id);
  render(
    <StoreProvider store={store}>
      <RoutinePage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, cards, morning };
}

const items = () =>
  within(screen.getByRole('list', { name: 'Items' }))
    .getAllByRole('link')
    .map((a) => a.textContent);

describe('the routine screen (part 5.2b)', () => {
  it('shows the name and the items in order, each linking to its card', async () => {
    const { cards } = await setup();
    expect(screen.getByRole('heading', { level: 1, name: 'Routine' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Morning');
    expect(items()).toEqual(['Make bed', 'Stretch', 'Vitamins']);
    expect(screen.getByRole('link', { name: 'Stretch' })).toHaveAttribute(
      'href',
      `#/card/${cards[1]?.id ?? ''}`,
    );
  });

  it('renames on Enter, and says why a name can’t be used', async () => {
    const { repos, morning } = await setup();
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.clear(name);
    await userEvent.type(name, 'evening{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'There’s already a routine called “evening”.',
    );
    await userEvent.clear(name);
    await userEvent.type(name, '{Enter}');
    expect(screen.getByRole('alert')).toHaveTextContent('Give the routine a name.');

    await userEvent.type(name, 'Early start');
    fireEvent.blur(name);
    await waitFor(async () => {
      expect((await repos.routines.get(morning.id))?.name).toBe('Early start');
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('Escape puts the name back', async () => {
    await setup();
    const name = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.type(name, ' routine{Escape}');
    expect(name).toHaveValue('Morning');
  });

  it('Reorder shows ▲ ▼ to move items; Done hides them', async () => {
    const { repos, morning, cards } = await setup();
    expect(screen.queryByRole('button', { name: 'Move Stretch up' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Reorder' }));
    expect(screen.getByRole('button', { name: 'Move Make bed up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Vitamins down' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Move Vitamins up' }));
    await waitFor(() => {
      expect(items()).toEqual(['Make bed', 'Vitamins', 'Stretch']);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Move Make bed down' }));
    await waitFor(() => {
      expect(items()).toEqual(['Vitamins', 'Make bed', 'Stretch']);
    });
    expect((await repos.routines.get(morning.id))?.cardIds).toEqual(
      [cards[2], cards[0], cards[1]].map((c) => c?.id),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('button', { name: 'Move Stretch up' })).not.toBeInTheDocument();
  });

  it('each item has a drag handle that keyboards can use too', async () => {
    await setup();
    const handle = screen.getByRole('button', { name: 'Move Make bed' });
    // dnd-kit's sortable handle: announced as sortable, with instructions for Space + arrows.
    expect(handle).toHaveAttribute('aria-roledescription', 'sortable');
    expect(handle).toHaveAttribute('aria-describedby');
    // Picking it up with Space needs layout, which jsdom lacks: the E2E test moves it.
  });

  it('+ Add item adds a new daily card at the end, ready for the next', async () => {
    const { repos, morning } = await setup();
    const add = screen.getByRole('textbox', { name: 'Add an item to Morning' });
    await userEvent.type(add, 'Drink water{Enter}');
    await waitFor(() => {
      expect(items()).toEqual(['Make bed', 'Stretch', 'Vitamins', 'Drink water']);
    });
    expect(add).toHaveValue('');
    expect(add).toHaveFocus();
    await userEvent.type(add, 'Open curtains{Enter}');
    await waitFor(() => {
      expect(items()).toHaveLength(5);
    });
    expect((await repos.routines.get(morning.id))?.cardIds).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
  });

  it('takes an item out, with Undo', async () => {
    const { repos, cards } = await setup();
    await userEvent.click(screen.getByRole('button', { name: 'Take Stretch out of the routine' }));
    expect(await screen.findByText('Took “Stretch” out of “Morning”')).toBeInTheDocument();
    await waitFor(() => {
      expect(items()).toEqual(['Make bed', 'Vitamins']);
    });
    expect((await repos.cards.get(cards[1]?.id ?? ''))?.status).toBe('active');
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(items()).toEqual(['Make bed', 'Stretch', 'Vitamins']);
    });
  });

  it('deletes the routine, keeping its cards, with Undo', async () => {
    const { repos, cards, morning } = await setup();
    await userEvent.click(screen.getByRole('button', { name: 'Delete routine' }));
    expect(
      await screen.findByText('Deleted “Morning”. Its cards stay on Today.'),
    ).toBeInTheDocument();
    expect(await repos.routines.get(morning.id)).toBeUndefined();
    expect((await repos.cards.list()).map((c) => c.routineId)).toEqual([null, null, null]);
    expect(screen.getByText(/This routine isn’t in your box any more/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect((await repos.cards.get(cards[0]?.id ?? ''))?.routineId).toBe(morning.id);
    });
  });

  it('says so when the routine is gone', async () => {
    const { store } = await testStore({ firstRunDone: true });
    await store.getState().load();
    window.location.hash = hrefForRoutine('gone');
    render(
      <StoreProvider store={store}>
        <RoutinePage />
      </StoreProvider>,
    );
    expect(screen.getByRole('link', { name: 'Back to Today' })).toBeVisible();
  });

  it('with one item there is nothing to reorder; with none, a hint', async () => {
    await setup(['Make bed']);
    expect(screen.queryByRole('button', { name: 'Reorder' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Take Make bed out of the routine' }));
    // The last item gone: the routine goes too (D-106).
    expect(await screen.findByText(/This routine isn’t in your box any more/)).toBeInTheDocument();
  });
});

describe('the routine’s Time of day (D-186)', () => {
  it('is not there unless turned on in Settings', async () => {
    await setup();
    expect(screen.queryByRole('group', { name: 'Time of day' })).toBeNull();
  });

  it('puts the routine in the area picked, at its end', async () => {
    const { repos, morning } = await setup(undefined, true);
    const row = screen.getByRole('group', { name: 'Time of day' });
    expect(within(row).getByRole('radio', { name: 'Afternoon' })).toBeChecked();
    await userEvent.click(within(row).getByRole('radio', { name: 'Morning' }));
    await waitFor(async () => {
      expect(await repos.routines.get(morning.id)).toMatchObject({
        dayPart: 'morning',
        dayPlace: null,
      });
    });
    expect(within(row).getByRole('radio', { name: 'Morning' })).toBeChecked();
  });
});
