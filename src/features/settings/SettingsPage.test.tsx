import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { StoreProvider } from '@state/index';
import { testStore } from '../../test/store';
import SettingsPage from './SettingsPage';

describe('SettingsPage', () => {
  it('turns the gaps left by completed cards off and on, and saves the choice (D-081)', async () => {
    const { store, repos } = await testStore({ firstRunDone: true });
    await store.getState().load();
    render(
      <StoreProvider store={store}>
        <SettingsPage />
      </StoreProvider>,
    );
    const gaps = screen.getByRole('checkbox', { name: /Leave a gap where completed cards were/ });
    expect(gaps).toBeChecked();
    await userEvent.click(gaps);
    await waitFor(async () => {
      expect((await repos.settings.get()).autoCondense).toBe(true);
    });
    expect(gaps).not.toBeChecked();
    await userEvent.click(gaps);
    await waitFor(() => {
      expect(store.getState().settings.autoCondense).toBe(false);
    });
  });

  it('links to the style guide', async () => {
    const { store } = await testStore({ firstRunDone: true });
    render(
      <StoreProvider store={store}>
        <SettingsPage />
      </StoreProvider>,
    );
    expect(screen.getByRole('link', { name: 'Style guide' })).toHaveAttribute(
      'href',
      '#/styleguide',
    );
  });
});
