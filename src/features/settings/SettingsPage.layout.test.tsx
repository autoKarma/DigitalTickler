import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createCard, localDate } from '@domain/model';
import { StoreProvider } from '@state/index';
import { StoreToast } from '@app/shell/StoreToast';
import { testStore } from '../../test/store';
import SettingsPage from './SettingsPage';

// Thursday, Dec 3 2026 (the test store's clock).
async function open() {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  await repos.cards.saveMany(
    [
      { title: 'Renew passport', categoryId: 'oneTime', tabId: 'nextWeek' },
      { title: 'Paint the fence', categoryId: 'idea', tabId: 'spring' },
      { title: 'Dentist', categoryId: 'oneTime', dueDate: localDate('2026-12-08') },
    ].map((input, i) => ({
      ...createCard({ status: 'active', ...input }, ctx),
      id: `c${String(i)}`,
    })),
  );
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <SettingsPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, section: screen.getByRole('region', { name: 'Card box layout' }) };
}

describe('Card box layout in Settings (part 10.3, D-176)', () => {
  it('comes first and shows the layout in use', async () => {
    const { section } = await open();
    expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('Card box layout');
    expect(within(section).getByRole('radio', { name: /^Days \+ Seasons/ })).toBeChecked();
  });

  it('previews the moves, and switches only on Switch', async () => {
    const { store, section } = await open();
    await userEvent.click(within(section).getByRole('radio', { name: /^Daily \/ Weekly/ }));
    const sheet = screen.getByRole('dialog', { name: 'Switch to Daily / Weekly / Monthly?' });
    expect(sheet).toHaveTextContent('1 card stays where it is. 2 cards move:');
    const groups = within(within(sheet).getByRole('list', { name: 'Cards that move' }))
      .getAllByRole('group')
      .map((g) => g.querySelector('summary')?.textContent);
    expect(groups).toEqual(['Next week → Weekly (1)', 'Spring → Mon, Mar 1 (1)']);
    expect(store.getState().settings.mode).toBe('daysSeasons');

    await userEvent.click(within(sheet).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(section).getByRole('radio', { name: /^Days \+ Seasons/ })).toBeChecked();
  });

  it('Switch moves the cards and changes the layout; Undo puts both back', async () => {
    const { store, repos, section } = await open();
    await userEvent.click(within(section).getByRole('radio', { name: /^Classic/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Switch to Classic tickler' }));
    expect(await screen.findByText('Switched to Classic tickler')).toBeInTheDocument();
    expect(store.getState().settings.mode).toBe('classic');
    expect(within(section).getByRole('radio', { name: /^Classic/ })).toBeChecked();
    expect(await repos.cards.get('c0')).toMatchObject({ tabId: null, dueDate: '2026-12-10' });
    expect(await repos.cards.get('c1')).toMatchObject({ tabId: 'mar' });

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(store.getState().settings.mode).toBe('daysSeasons');
    });
    expect(await repos.cards.get('c0')).toMatchObject({ tabId: 'nextWeek', dueDate: null });
  });
});

describe('the preview when no other cards stay (D-176)', () => {
  it('only says what moves, or that nothing needs to', async () => {
    const { store, repos, ctx } = await testStore({ firstRunDone: true });
    await repos.cards.save({
      ...createCard(
        { title: 'Renew passport', categoryId: 'oneTime', tabId: 'nextWeek', status: 'active' },
        ctx,
      ),
      id: 'c0',
    });
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <SettingsPage />
      </StoreProvider>,
    );
    await userEvent.click(screen.getByRole('radio', { name: /^Classic/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent(
      /^Switch to Classic tickler\?1 card moves:/,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await store.getState().switchMode('classic');
    await userEvent.click(screen.getByRole('radio', { name: /^Days \+ Seasons/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent(
      '1 card stays where it is. Nothing needs to move.',
    );
  });
});
