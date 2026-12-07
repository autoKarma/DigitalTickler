import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { StorageLike } from '@data/storage';
import { StoreProvider } from '@state/index';
import { testStore } from '../../test/store';
import SettingsPage from './SettingsPage';

async function open(storage?: StorageLike) {
  const { store } = await testStore({ firstRunDone: true }, undefined, storage);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <SettingsPage />
    </StoreProvider>,
  );
  return within(screen.getByRole('region', { name: 'Backup' }));
}

describe('Keeping the cards for good, in Settings → Backup (D-177)', () => {
  it('says the cards are kept when the browser agreed', async () => {
    const section = await open({
      persisted: () => Promise.resolve(false),
      persist: () => Promise.resolve(true),
    });
    expect(
      await section.findByText(/Your cards are kept on this device for good/),
    ).toBeInTheDocument();
    expect(section.queryByRole('button', { name: 'Keep my cards' })).not.toBeInTheDocument();
  });

  it('warns when the browser refused, and asks again from a tap', async () => {
    const persist = vi.fn(() => Promise.resolve(false));
    const section = await open({ persisted: () => Promise.resolve(false), persist });
    expect(
      await section.findByText(
        'Your browser may clear your cards if this device runs low on space.',
      ),
    ).toBeInTheDocument();

    await userEvent.click(section.getByRole('button', { name: 'Keep my cards' }));
    expect(await section.findByText(/The browser said no/)).toBeInTheDocument();

    persist.mockResolvedValue(true);
    await userEvent.click(section.getByRole('button', { name: 'Keep my cards' }));
    expect(
      await section.findByText(/Your cards are kept on this device for good/),
    ).toBeInTheDocument();
  });

  it('suggests exporting when the browser can’t keep the cards', async () => {
    const section = await open();
    expect(
      await section.findByText(
        'This browser can’t promise to keep your cards. Export your data often.',
      ),
    ).toBeInTheDocument();
  });
});
