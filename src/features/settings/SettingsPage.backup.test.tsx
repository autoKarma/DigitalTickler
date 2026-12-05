import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, createRoutine } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testStore } from '../../test/store';
import SettingsPage from './SettingsPage';

let saved: Blob[] = [];

beforeEach(() => {
  saved = [];
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: vi.fn((blob: Blob) => {
      saved.push(blob);
      return 'blob:backup';
    }),
    revokeObjectURL: vi.fn(),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function open() {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  const rent = createCard(
    { categoryId: 'oneTime', title: 'Pay rent', status: 'active', tabId: 'someday' },
    ctx,
  );
  const bed = createCard({ categoryId: 'daily', title: 'Make bed', status: 'active' }, ctx);
  await repos.cards.saveMany([rent, bed]);
  await repos.routines.save(createRoutine({ name: 'Morning', cardIds: [bed.id] }, ctx));
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <SettingsPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, ctx, section: screen.getByRole('region', { name: 'Backup' }) };
}

const fileOf = (text: string) => new File([text], 'backup.json', { type: 'application/json' });

describe('Backup in Settings (part 7.3c)', () => {
  it('exports all the data as a file and shows when (D-156)', async () => {
    const { section } = await open();
    expect(section).toHaveTextContent('Not exported yet.');
    await userEvent.click(within(section).getByRole('button', { name: 'Export my data' }));
    await waitFor(() => {
      expect(saved).toHaveLength(1);
    });
    const [blob] = saved;
    if (!blob) throw new Error('nothing saved');
    const backup = JSON.parse(await blob.text()) as { data: { cards: unknown[] } };
    expect(backup.data.cards).toHaveLength(2);
    expect(section).toHaveTextContent(/Last exported Dec 3, 2026\./);
  });

  it('says what a backup holds and what it replaces, offers an export first, then imports with Undo', async () => {
    const { store } = await open();
    const { json } = await store.getState().exportData();
    // A settings change after the backup was made, which the import replaces.
    await store.getState().updateSettings({ cardsPerView: 12 });

    await userEvent.upload(screen.getByLabelText('Backup file'), fileOf(json));
    const sheet = await screen.findByRole('dialog', { name: 'Import this backup?' });
    expect(sheet).toHaveTextContent('Backup from Dec 3, 2026: 2 cards and 1 routine.');
    expect(sheet).toHaveTextContent(
      'Importing replaces everything you have now: 2 cards and 1 routine, and all your settings.',
    );

    await userEvent.click(within(sheet).getByRole('button', { name: 'Export my data first' }));
    expect(await within(sheet).findByRole('button', { name: 'Exported ✓' })).toBeDisabled();
    expect(saved).toHaveLength(1);

    await userEvent.click(within(sheet).getByRole('button', { name: 'Replace my data' }));
    const toast = await screen.findByText('Imported 2 cards from the Dec 3, 2026 backup.');
    await waitFor(() => {
      expect(toast).toBeVisible();
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(store.getState().settings.cardsPerView).toBe(8);

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(store.getState().settings.cardsPerView).toBe(12);
    });
  });

  it('Cancel leaves everything as it was', async () => {
    const { store } = await open();
    const { json } = await store.getState().exportData();
    await store.getState().updateSettings({ cardsPerView: 12 });
    await userEvent.upload(screen.getByLabelText('Backup file'), fileOf(json));
    const sheet = await screen.findByRole('dialog', { name: 'Import this backup?' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(store.getState().settings.cardsPerView).toBe(12);
  });

  it('says why a file can’t be imported', async () => {
    await open();
    await userEvent.upload(screen.getByLabelText('Backup file'), fileOf('{"photos": []}'));
    const sheet = await screen.findByRole('dialog', { name: 'Can’t import this file' });
    expect(sheet).toHaveTextContent('That file isn’t a Digital Tickler backup.');
    await userEvent.click(within(sheet).getByRole('button', { name: 'OK' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
