import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createCard } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import { StoreToast } from '@app/shell/StoreToast';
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
        <StoreToast />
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
        <StoreToast />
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
        <StoreToast />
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
        <StoreToast />
      </StoreProvider>,
    );
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Make bed');
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    expect(await screen.findByText('Filed “Make bed”')).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('');
    expect(screen.getByRole('radio', { name: 'Daily' })).toHaveAttribute('aria-checked', 'true');
    expect(await repos.cards.list()).toMatchObject([{ title: 'Make bed', status: 'active' }]);

    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(screen.queryByText('Filed “Make bed”')).not.toBeInTheDocument();
    });
  });

  it('keeps the card on screen when something is missing', async () => {
    const { store } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Dentist');
    await userEvent.click(screen.getByRole('button', { name: 'File' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a date or a tab');
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Dentist');
  });

  it('Discard throws the card away and starts a blank one; Undo brings it back', async () => {
    const { store, repos } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Half an idea');
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(await repos.cards.list()).toHaveLength(1);

    await userEvent.click(screen.getByRole('button', { name: 'Discard card' }));
    expect(await screen.findByText('Discarded “Half an idea”')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('');
    expect(await repos.cards.list()).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Half an idea');
    });
    expect(await repos.cards.list()).toMatchObject([{ title: 'Half an idea', status: 'draft' }]);
  });

  it('Discard on a card never saved just starts again', async () => {
    const { store } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Discard card' }));
    expect(await screen.findByText('Discarded the card')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(store.getState().cards).toHaveLength(1);
    });
  });

  it('tapping a tab files the card there, with Edit in the toast', async () => {
    const { store, repos } = await setup();
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <CardEditorPage />
        <StoreToast />
      </StoreProvider>,
    );
    await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Dentist');
    await userEvent.click(screen.getByRole('button', { name: 'File in Monday' }));
    expect(await screen.findByText('Filed “Dentist”')).toBeInTheDocument();
    const [filed] = await repos.cards.list();
    expect(filed).toMatchObject({ status: 'active', dueDate: '2026-12-07', tabId: null });
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(window.location.hash).toBe(`#/card/${filed?.id ?? ''}`);
    window.location.hash = '';
  });

  describe('quick dates above the keyboard (D-103)', () => {
    async function open(categoryId?: string) {
      const { store, repos } = await setup();
      if (categoryId) {
        await repos.cards.save(createCard({ categoryId, status: 'draft' }, testCtx()));
      }
      await store.getState().load();
      render(
        <StoreProvider store={store}>
          <CardEditorPage />
          <StoreToast />
        </StoreProvider>,
      );
      return { store, repos };
    }
    const chips = () => screen.queryByRole('group', { name: 'Quick file' });

    it('one-time cards get Today, Tomorrow, Next week, Next month and Pick a day…', async () => {
      await open();
      const group = chips();
      if (!group) throw new Error('no chips');
      expect(
        within(group)
          .getAllByRole('button')
          .map((b) => b.getAttribute('aria-label') ?? b.textContent),
      ).toEqual(['Today', 'Tomorrow', 'Next week', 'Next month', 'Pick a day…']);
      expect(screen.queryByRole('button', { name: 'Repeats' })).not.toBeInTheDocument();
    });

    it('a chip files the card at once, with the title kept focused until then', async () => {
      const { repos } = await open();
      const title = screen.getByRole('textbox', { name: 'Title' });
      await userEvent.type(title, 'Dentist');
      await userEvent.click(screen.getByRole('button', { name: 'Tomorrow' }));
      expect(await screen.findByText('Filed “Dentist”')).toBeInTheDocument();
      expect(await repos.cards.list()).toMatchObject([
        { title: 'Dentist', status: 'active', dueDate: '2026-12-04', tabId: null },
      ]);
    });

    it('Next week and Next month file the card undated in that tab', async () => {
      const { repos } = await open();
      await userEvent.type(screen.getByRole('textbox', { name: 'Title' }), 'Taxes');
      await userEvent.click(screen.getByRole('button', { name: 'Next month' }));
      expect(await screen.findByText('Filed “Taxes”')).toBeInTheDocument();
      expect(await repos.cards.list()).toMatchObject([{ dueDate: null, tabId: 'nextMonth' }]);
    });

    it('a chip files nothing without a title, and says why', async () => {
      const { repos } = await open();
      await userEvent.click(screen.getByRole('button', { name: 'Today' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('Give the card a title first.');
      expect(await repos.cards.list()).toEqual([]);
    });

    it('marks the chip for the date already chosen', async () => {
      await open();
      fireEvent.change(screen.getByLabelText('Date'), { target: { value: '2026-12-04' } });
      expect(screen.getByRole('button', { name: 'Tomorrow' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    });

    it('Pick a day… leaves the title and goes to the date', async () => {
      await open();
      const title = screen.getByRole('textbox', { name: 'Title' });
      await userEvent.type(title, 'Dentist');
      await userEvent.click(screen.getByRole('button', { name: 'Pick a day…' }));
      expect(screen.getByLabelText('Date')).toHaveFocus();
    });

    it('recurring cards get a Repeats button instead, which goes to the schedule', async () => {
      await open('recurring');
      expect(chips()).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Repeats' }));
      expect(screen.getByRole('combobox', { name: 'Repeats' })).toHaveFocus();
    });

    it('daily cards get neither', async () => {
      await open('daily');
      expect(chips()).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Repeats' })).not.toBeInTheDocument();
    });
  });
});
