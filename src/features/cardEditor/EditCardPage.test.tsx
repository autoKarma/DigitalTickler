import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, localDate as d, type Card, type Settings } from '@domain/model';
import { StoreProvider } from '@state/index';
import { carry } from '../../test/carry';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import EditCardPage from './EditCardPage';

afterEach(() => {
  window.location.hash = '';
});

async function setup(card: Partial<Card> = {}, path = '', settings: Partial<Settings> = {}) {
  const { store, repos } = await testStore({ firstRunDone: true, ...settings });
  const saved = createCard(
    { categoryId: 'oneTime', title: 'Call mom', status: 'active', tabId: 'nextWeek', ...card },
    testCtx(),
  );
  await repos.cards.save(saved);
  await store.getState().load();
  window.location.hash = `#/card/${saved.id}${path}`;
  render(
    <StoreProvider store={store}>
      <EditCardPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, card: saved };
}

describe('EditCardPage (the pencil, WL 7.8)', () => {
  it('shows the card with Save and Delete, where it is filed', async () => {
    await setup();
    expect(screen.getByRole('heading', { level: 1, name: 'Edit card' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Call mom');
    expect(screen.getByText('Filed in Next week')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Save' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Delete card' })).toBeVisible();
  });

  it('saves changes and keeps the card where it is', async () => {
    const { repos, card } = await setup();
    const title = screen.getByRole('textbox', { name: 'Title' });
    await userEvent.clear(title);
    await userEvent.type(title, 'Call dad');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Saved “Call dad”')).toBeInTheDocument();
    expect(await repos.cards.get(card.id)).toMatchObject({ title: 'Call dad', tabId: 'nextWeek' });
  });

  it('does not save a card without a title', async () => {
    const { repos, card } = await setup();
    await userEvent.clear(screen.getByRole('textbox', { name: 'Title' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Give the card a title first.');
    expect((await repos.cards.get(card.id))?.title).toBe('Call mom');
  });

  it('moves the card when it is dropped on another folder (7.4)', async () => {
    const { repos, card } = await setup();
    const { menu, drop } = await carry(screen.getByText('Drag the card to a folder'), 'Saturday');
    expect(menu).toHaveAccessibleName('File “Call mom” in…');
    await drop();
    await waitFor(async () => {
      expect(await repos.cards.get(card.id)).toMatchObject({ dueDate: '2026-12-05', tabId: null });
    });
  });

  it('a quick date chip saves the card in that tab (D-103)', async () => {
    const { repos, card } = await setup();
    await userEvent.click(screen.getByRole('button', { name: 'Today' }));
    await waitFor(async () => {
      expect(await repos.cards.get(card.id)).toMatchObject({ dueDate: '2026-12-03', tabId: null });
    });
  });

  it('deletes the card, with Undo', async () => {
    const { repos, store, card } = await setup();
    await userEvent.click(screen.getByRole('button', { name: 'Delete card' }));
    expect(await screen.findByText('Deleted “Call mom”')).toBeInTheDocument();
    expect(await repos.cards.get(card.id)).toBeUndefined();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(store.getState().cards).toHaveLength(1);
    });
    expect((await repos.cards.get(card.id))?.title).toBe('Call mom');
  });

  it('says so when the card is gone', async () => {
    const { store } = await testStore({ firstRunDone: true });
    await store.getState().load();
    window.location.hash = '#/card/missing';
    render(
      <StoreProvider store={store}>
        <EditCardPage />
      </StoreProvider>,
    );
    expect(screen.getByText(/This card isn’t in your box any more/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to Today' })).toHaveAttribute('href', '#/');
  });

  it('sends a card still being written to the New card screen', async () => {
    await setup({ status: 'draft', tabId: null });
    await waitFor(() => {
      expect(window.location.hash).toBe('#/new');
    });
  });
});

describe('EditCardPage opened as a project (part 9.3, D-170)', () => {
  it('shows the card as a project with an empty step line; Save makes it one', async () => {
    const { repos, card } = await setup({ title: 'Do taxes' }, '/project');
    expect(screen.getByRole('radio', { name: 'Project' })).toHaveAttribute('aria-checked', 'true');
    // Nothing is saved before Save.
    expect((await repos.cards.get(card.id))?.categoryId).toBe('oneTime');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      expect((await repos.cards.get(card.id))?.categoryId).toBe('project');
    });
  });
});

describe('the Time of day row (D-186)', () => {
  it('is not there unless turned on in Settings', async () => {
    await setup({ categoryId: 'daily', tabId: null });
    expect(screen.queryByRole('group', { name: /Time of day/ })).toBeNull();
  });

  it('gives a daily card its usual area, saved with the card', async () => {
    const { repos, card } = await setup({ categoryId: 'daily', tabId: null }, '', {
      dayPartChoices: true,
    });
    const row = screen.getByRole('group', { name: 'Time of day' });
    expect(screen.getByRole('radio', { name: 'Afternoon' })).toBeChecked();
    await userEvent.click(within(row).getByRole('radio', { name: 'Morning' }));
    expect((await repos.cards.get(card.id))?.dayPart).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      expect(await repos.cards.get(card.id)).toMatchObject({ dayPart: 'morning', dayPlace: null });
    });
  });

  it('moves a one-time card on today’s table at once, for today only', async () => {
    const { store, card } = await setup({ tabId: null, dueDate: d('2026-12-03') }, '', {
      dayPartChoices: true,
    });
    const row = screen.getByRole('group', { name: 'Time of day (today only)' });
    await userEvent.click(within(row).getByRole('radio', { name: 'Evening' }));
    await waitFor(() => {
      expect(store.getState().table.placed[card.id]).toMatchObject({ part: 'evening' });
    });
    expect(screen.getByRole('radio', { name: 'Evening' })).toBeChecked();
  });

  it('has no row for a one-time card that isn’t on today’s table', async () => {
    await setup({}, '', { dayPartChoices: true });
    expect(screen.queryByRole('group', { name: /Time of day/ })).toBeNull();
  });
});
