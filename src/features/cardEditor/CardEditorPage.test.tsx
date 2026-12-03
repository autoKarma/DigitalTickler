import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createCard } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import CardEditorPage from './CardEditorPage';

function setup() {
  return testStore({ firstRunDone: true });
}

describe('CardEditorPage', () => {
  it('saves the card being written, and picks it up again later', async () => {
    const { store, repos } = await setup();
    await store.getState().load();
    const view = render(
      <StoreProvider store={store}>
        <CardEditorPage />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Water plants');
    // Leaving the screen saves what is pending straight away.
    view.unmount();
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    const saved = await repos.cards.list();
    expect(saved).toMatchObject([{ title: 'Water plants', status: 'draft' }]);

    render(
      <StoreProvider store={store}>
        <CardEditorPage />
      </StoreProvider>,
    );
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Water plants');
  });

  it('saves after a short pause in typing', async () => {
    const { store, repos } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Dust');
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(await repos.cards.list()).toMatchObject([{ title: 'Dust' }]);
  });

  it('files the card, says so, and starts a new blank card of the same type', async () => {
    const { store, repos } = await setup();
    await repos.cards.save(
      createCard({ categoryId: 'daily', title: 'Make bed', status: 'draft' }, testCtx()),
    );
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
      </StoreProvider>,
    );
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Make bed');
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    expect(await screen.findByText('Filed “Make bed”')).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('');
    expect(screen.getByRole('radio', { name: 'Daily' })).toHaveAttribute('aria-checked', 'true');
    expect(await repos.cards.list()).toMatchObject([{ title: 'Make bed', status: 'active' }]);

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Filed “Make bed”')).not.toBeInTheDocument();
  });

  it('keeps the card on screen when something is missing', async () => {
    const { store } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Dentist');
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a date or a tab');
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Dentist');
  });
});
