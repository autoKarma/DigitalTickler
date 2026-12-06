import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, type Card } from '@domain/model';
import { StoreProvider } from '@state/index';
import { carry } from '../../test/carry';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import EditCardPage from './EditCardPage';

afterEach(() => {
  window.location.hash = '';
});

async function setup(card: Partial<Card> = {}, path = '') {
  const { store, repos } = await testStore({ firstRunDone: true });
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
