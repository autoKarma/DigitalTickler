import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, createRoutine } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import CardEditorPage from './CardEditorPage';
import EditCardPage from './EditCardPage';

afterEach(() => {
  window.location.hash = '';
});

/** The New card screen with a daily card chosen, and a Morning routine with two cards. */
async function newCard({ withRoutine = true } = {}) {
  const { store, repos } = await testStore({ firstRunDone: true });
  const ctx = testCtx();
  const members = [1, 2].map((n) =>
    createCard({ categoryId: 'daily', title: `Morning ${String(n)}`, status: 'active' }, ctx),
  );
  await repos.cards.saveMany(members);
  if (withRoutine) {
    await repos.routines.save(
      createRoutine({ name: 'Morning', cardIds: members.map((c) => c.id) }, ctx),
    );
  }
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <CardEditorPage />
      <StoreToast />
    </StoreProvider>,
  );
  await userEvent.click(screen.getByRole('radio', { name: 'Daily' }));
  return { store, repos };
}

const rail = () => screen.getByRole('group', { name: 'Routines' });

describe('the routines rail (part 5.1)', () => {
  it('is offered for daily cards only; other cards drag to the slide-out folders', async () => {
    await newCard();
    expect(within(rail()).getByRole('button', { name: 'Add to Morning, 2 cards' })).toBeVisible();
    expect(within(rail()).getByRole('button', { name: '+ New routine' })).toBeVisible();
    expect(screen.queryByRole('group', { name: 'File in a tab' })).not.toBeInTheDocument();
    expect(screen.getByText('Drag the card to a routine')).toBeVisible();
    // A new card isn't in a routine yet, so there's nothing to take it out of.
    expect(screen.queryByRole('button', { name: 'Not in a routine' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('radio', { name: 'One-time' }));
    expect(screen.queryByRole('group', { name: 'Routines' })).not.toBeInTheDocument();
    expect(screen.getByText('Drag the card to a folder')).toBeVisible();
  });

  it('carrying a daily card does not slide the folders out (7.4)', async () => {
    await newCard();
    fireEvent.mouseDown(screen.getByText('Drag the card to a routine'), {
      button: 0,
      clientX: 10,
      clientY: 10,
    });
    fireEvent.mouseMove(document, { clientX: 30, clientY: 30 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.mouseUp(document, { clientX: 30, clientY: 30 });
    // dnd-kit stops clicks for 50 ms after a drop.
    await act(() => new Promise((resolve) => setTimeout(resolve, 60)));
  });

  it('tapping a routine files the card there and starts a new daily card', async () => {
    const { repos } = await newCard();
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Stretch');
    await userEvent.click(screen.getByRole('button', { name: 'Add to Morning, 2 cards' }));
    expect(await screen.findByText('Added to “Morning”')).toBeInTheDocument();
    const [morning] = await repos.routines.list();
    expect(morning?.cardIds).toHaveLength(3);
    const filed = (await repos.cards.list()).find((c) => c.title === 'Stretch');
    expect(filed).toMatchObject({ status: 'active', routineId: morning?.id });
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('');
    expect(screen.getByRole('radio', { name: 'Daily' })).toHaveAttribute('aria-checked', 'true');
    expect(within(rail()).getByRole('button', { name: 'Add to Morning, 3 cards' })).toBeVisible();
  });

  it('says the card needs a title, and files nothing', async () => {
    const { repos } = await newCard();
    await userEvent.click(screen.getByRole('button', { name: 'Add to Morning, 2 cards' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Give the card a title first.');
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveFocus();
    expect((await repos.routines.list())[0]?.cardIds).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: '+ New routine' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Give the card a title first.');
    expect(screen.queryByRole('textbox', { name: 'New routine name' })).not.toBeInTheDocument();
  });

  it('starts a new routine: asks for its name, then files the card there', async () => {
    const { repos } = await newCard({ withRoutine: false });
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Read');
    await userEvent.click(screen.getByRole('button', { name: '+ New routine' }));
    const name = screen.getByRole('textbox', { name: 'New routine name' });
    expect(name).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
    await userEvent.type(name, 'Evening{Enter}');
    expect(await screen.findByText('Added to “Evening”')).toBeInTheDocument();
    const routines = await repos.routines.list();
    expect(routines.map((r) => [r.name, r.cardIds.length])).toEqual([['Evening', 1]]);
    expect(within(rail()).getByRole('button', { name: 'Add to Evening, 1 card' })).toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'New routine name' })).not.toBeInTheDocument();
  });

  it('Cancel and Escape close the name field and keep the card', async () => {
    await newCard();
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Read');
    await userEvent.click(screen.getByRole('button', { name: '+ New routine' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('textbox', { name: 'New routine name' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: '+ New routine' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: 'New routine name' })).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Read');
  });

  it('a new routine with the name of one there joins that one', async () => {
    const { repos } = await newCard();
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Stretch');
    await userEvent.click(screen.getByRole('button', { name: '+ New routine' }));
    await userEvent.type(screen.getByRole('textbox', { name: 'New routine name' }), 'morning ');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByText('Added to “Morning”')).toBeInTheDocument();
    expect((await repos.routines.list()).map((r) => r.cardIds.length)).toEqual([3]);
  });

  it('File still files a daily card on its own', async () => {
    const { repos } = await newCard();
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Floss');
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    expect(await screen.findByText('Filed “Floss”')).toBeInTheDocument();
    const floss = (await repos.cards.list()).find((c) => c.title === 'Floss');
    expect(floss).toMatchObject({ status: 'active', routineId: null });
  });
});

describe('the routines rail on a finished card (the pencil)', () => {
  async function editCard(inRoutine: boolean) {
    const { store, repos } = await testStore({ firstRunDone: true });
    const ctx = testCtx();
    const card = createCard({ categoryId: 'daily', title: 'Stretch', status: 'active' }, ctx);
    const other = createCard({ categoryId: 'daily', title: 'Read', status: 'active' }, ctx);
    await repos.cards.saveMany([card, other]);
    const morning = createRoutine({ name: 'Morning', cardIds: inRoutine ? [card.id] : [] }, ctx);
    const evening = createRoutine({ name: 'Evening', cardIds: [other.id] }, ctx);
    await repos.routines.save(morning);
    await repos.routines.save(evening);
    await store.getState().load();
    window.location.hash = `#/card/${card.id}`;
    render(
      <StoreProvider store={store}>
        <EditCardPage />
        <StoreToast />
      </StoreProvider>,
    );
    return { repos, card, morning, evening };
  }

  it('outlines the routine the card is in, and moves it to another', async () => {
    const { repos, card, evening } = await editCard(true);
    expect(screen.getByRole('button', { name: 'In Morning, 1 card' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add to Evening, 1 card' }));
    expect(await screen.findByText('Added to “Evening”')).toBeInTheDocument();
    expect((await repos.cards.get(card.id))?.routineId).toBe(evening.id);
    // Morning had only this card, so it is gone.
    expect((await repos.routines.list()).map((r) => r.name)).toEqual(['Evening']);
  });

  it('takes the card out of its routine', async () => {
    const { repos, card } = await editCard(true);
    await userEvent.click(screen.getByRole('button', { name: 'Not in a routine' }));
    expect(await screen.findByText('Taken out of “Morning”')).toBeInTheDocument();
    await waitFor(async () => {
      expect((await repos.cards.get(card.id))?.routineId).toBeNull();
    });
  });

  it('keeps edits made before choosing a routine', async () => {
    const { repos, card } = await editCard(false);
    expect(screen.queryByRole('button', { name: 'Not in a routine' })).not.toBeInTheDocument();
    const title = screen.getByRole('textbox', { name: 'Title' });
    await userEvent.clear(title);
    await userEvent.type(title, 'Stretch well');
    await userEvent.click(screen.getByRole('button', { name: 'Add to Evening, 1 card' }));
    expect(await screen.findByText('Added to “Evening”')).toBeInTheDocument();
    expect(await repos.cards.get(card.id)).toMatchObject({ title: 'Stretch well' });
  });
});
