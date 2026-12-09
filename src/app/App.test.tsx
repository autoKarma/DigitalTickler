import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { fixedClock } from '@domain/clock';
import { createCard, localDate, sequentialIds } from '@domain/model';
import { createAppStore } from '@state/appStore';
import { App } from '@app/App';
import { testCtx } from '../test/db';
import { testStore } from '../test/store';

afterEach(() => {
  window.location.hash = '';
});

async function openApp(settings = {}) {
  const setup = await testStore(settings);
  render(<App store={setup.store} />);
  return setup;
}

describe('App first run', () => {
  it('shows a loading message, then the layout chooser on the first start', async () => {
    await openApp();
    expect(screen.getByRole('status')).toHaveTextContent('Opening your card box');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome to Digital Tickler' }),
    ).toBeVisible();
  });

  it('offers the starter packs after the layout is chosen, then Today; the choice is kept', async () => {
    const { repos } = await openApp();
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Want a head start?' }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: 'Look inside “Up and dressed”' })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    expect(screen.getByText('Thursday, December 3')).toBeVisible();
    expect(await repos.settings.get()).toMatchObject({ firstRunDone: true, mode: 'daysSeasons' });
  });

  it('adds a pack on the first run: the button becomes Go to Today, and the cards are there', async () => {
    const { repos } = await openApp();
    await userEvent.click(await screen.findByRole('button', { name: 'Start' }));
    await userEvent.click(
      await screen.findByRole('button', { name: 'Look inside “Up and dressed”' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Add 5' }));
    expect(await screen.findByText('Added “Up and dressed”')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Go to Today' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    expect(screen.getByText('Make the bed')).toBeVisible();
    expect(await repos.routines.list()).toHaveLength(1);
  });

  it('goes straight to Today once the first run is done', async () => {
    await openApp({ firstRunDone: true });
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    expect(screen.queryByText('Welcome to Digital Tickler')).not.toBeInTheDocument();
  });

  it('restores a backup from the welcome screen, straight to Today (D-177)', async () => {
    // A backup made on another (or an earlier) box.
    const before = await testStore({ firstRunDone: true });
    await before.repos.cards.save(
      createCard(
        {
          categoryId: 'oneTime',
          title: 'Pay rent',
          status: 'active',
          dueDate: localDate('2026-12-03'),
        },
        before.ctx,
      ),
    );
    await before.store.getState().load();
    const { json } = await before.store.getState().exportData();

    const { repos } = await openApp();
    await screen.findByRole('heading', { level: 1, name: 'Welcome to Digital Tickler' });
    await userEvent.upload(
      screen.getByLabelText('Backup file'),
      new File(['{"hello":1}'], 'bad.json', { type: 'application/json' }),
    );
    expect(await screen.findByRole('alert')).toBeVisible();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Welcome to Digital Tickler' }),
    ).toBeVisible();

    await userEvent.upload(
      screen.getByLabelText('Backup file'),
      new File([json], 'backup.json', { type: 'application/json' }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
    // The toast fades in.
    await waitFor(() => {
      expect(screen.getByText('Restored 1 card from the Dec 3, 2026 backup.')).toBeVisible();
    });
    expect(screen.getByRole('heading', { name: 'Pay rent' })).toBeVisible();
    expect((await repos.cards.list()).map((c) => c.title)).toEqual(['Pay rent']);
  });

  it('says so when the cards cannot be opened', async () => {
    const store = createAppStore({
      clock: fixedClock('2026-12-03T12:00:00'),
      newId: sequentialIds('s'),
      connect: () => Promise.reject(new Error('IndexedDB is blocked')),
    });
    render(<App store={store} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('couldn’t be opened');
    expect(screen.getByText('IndexedDB is blocked')).toBeVisible();
  });
});

describe('App shell', () => {
  it('shows the card box at the top left with the real card count', async () => {
    const { repos } = await testStore({ firstRunDone: true });
    const ctx = testCtx();
    await repos.cards.saveMany([
      createCard(
        { categoryId: 'oneTime', title: 'A', status: 'active', dueDate: localDate('2026-12-03') },
        ctx,
      ),
      createCard({ categoryId: 'idea', title: 'B', status: 'active', tabId: 'someday' }, ctx),
      createCard({ categoryId: 'oneTime', title: 'Draft' }, ctx),
    ]);
    const store = createAppStore({
      clock: fixedClock('2026-12-03T12:00:00'),
      newId: sequentialIds('s'),
      connect: () => Promise.resolve(repos),
    });
    render(<App store={store} />);
    const banner = await screen.findByRole('banner');
    expect(within(banner).getByRole('button', { name: 'Card box, 2 cards' })).toBeVisible();
  });

  it('moves between the screens from the top bar', async () => {
    await openApp({ firstRunDone: true });
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Today' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    // Cards/Zones (part 8.1): a landing page with two halves, each opening its own list.
    const cardsZones = () => within(nav).getByRole('link', { name: 'Cards/Zones' });
    await userEvent.click(cardsZones());
    expect(await screen.findByRole('heading', { level: 1, name: 'Cards/Zones' })).toBeVisible();
    expect(cardsZones()).toHaveAttribute('aria-current', 'page');
    await userEvent.click(
      screen.getByRole('link', { name: /^Cards\s*Every card, to find and change$/ }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Cards' })).toBeVisible();
    expect(cardsZones()).toHaveAttribute('aria-current', 'page');
    await userEvent.click(
      within(screen.getByRole('main')).getByRole('link', { name: 'Cards/Zones' }),
    );
    await userEvent.click(
      await screen.findByRole('link', { name: /^Zones\s*Lists of tasks for one area or group$/ }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'Zones' })).toBeVisible();
    expect(cardsZones()).toHaveAttribute('aria-current', 'page');

    await userEvent.click(within(nav).getByRole('link', { name: 'Settings' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Style guide' })).toHaveAttribute(
      'href',
      '#/styleguide',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Card box, empty' }));
    expect(await screen.findByRole('dialog', { name: 'Card box' })).toBeVisible();
  });

  it('blows the card box up from the top bar to open a folder (part 6.4)', async () => {
    await openApp({ firstRunDone: true });
    const banner = await screen.findByRole('banner');
    await userEvent.click(within(banner).getByRole('button', { name: 'Card box, empty' }));
    const dialog = await screen.findByRole('dialog', { name: 'Card box' });
    const box = within(dialog).getByRole('group', { name: 'Card box' });
    // Every folder, named only (no card counts).
    expect(within(box).getByRole('button', { name: 'Someday' })).toBeVisible();
    expect(within(box).getByRole('button', { name: 'Archive' })).toBeVisible();

    await userEvent.click(within(box).getByRole('button', { name: 'Someday' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Someday' })).toBeVisible();
    expect(screen.getByText('No cards behind Someday.')).toBeVisible();
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    // Escape closes it without opening anything.
    await userEvent.click(within(banner).getByRole('button', { name: 'Card box, empty' }));
    await screen.findByRole('dialog', { name: 'Card box' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Someday' })).toBeVisible();
  });

  it('opens Today from today’s own tab in the card box (part 6.4)', async () => {
    window.location.hash = '#/box';
    await openApp({ firstRunDone: true });
    const box = await screen.findByRole('group', { name: 'Card box' });
    // The test clock is on Thursday.
    await userEvent.click(within(box).getByRole('button', { name: 'Thursday' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  });

  it('opens a new card from the top bar', async () => {
    await openApp({ firstRunDone: true });
    await userEvent.click(await screen.findByRole('link', { name: 'New card' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'New card' })).toBeVisible();
    expect(await screen.findByRole('textbox', { name: 'Title' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'New card' })).toHaveAttribute('aria-current', 'page');
  });

  it('opens the style guide from its hash route, even before the first run', async () => {
    window.location.hash = '#/styleguide';
    await openApp();
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Style guide' }, { timeout: 5000 }),
    ).toBeVisible();
  });
});
