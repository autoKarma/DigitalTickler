import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { hrefForCard } from '@app/router';
import { createCard, createZone, localDate as d, type CardInput, type Zone } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import CardsPage from './CardsPage';

// The test store's clock is Thursday, Dec 3 2026.
async function setup(cards: Partial<CardInput>[], zones: Zone[] = []) {
  const { store, repos } = await testStore({ firstRunDone: true });
  for (const zone of zones) await repos.zones.save(zone);
  const saved = cards.map((input, i) => ({
    ...createCard(
      { categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...input },
      testCtx(),
    ),
    id: `c${String(i)}`,
  }));
  await repos.cards.saveMany(saved);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <CardsPage />
    </StoreProvider>,
  );
  return { store, repos };
}

const SOME = [
  { title: 'Call mom', dueDate: d('2026-12-03') },
  { title: 'Book flights', dueDate: d('2026-12-19') },
  { title: 'Learn pottery', categoryId: 'idea', tabId: 'someday' },
  { title: 'Make the bed', categoryId: 'daily', filedOn: d('2026-12-01') },
  {
    title: 'Bought milk',
    status: 'done',
    doneAt: '2026-12-02T10:00:00.000Z',
    details: [{ id: 'b', type: 'text', text: 'Oat milk' }],
  },
] as Partial<CardInput>[];

const rows = () =>
  within(screen.getByRole('list', { name: 'Cards' }))
    .getAllByRole('link')
    .map((link) => link.textContent);

async function pick(chip: string, option: string) {
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${chip}`) }));
  const menu = screen.getByRole('dialog', { name: chip });
  await userEvent.click(within(menu).getByLabelText(option));
  const done = within(menu).queryByRole('button', { name: 'Done' });
  if (done) await userEvent.click(done);
}

describe('CardsPage (part 7.2a, WL 7.10)', () => {
  it('lists the cards in the box, in box order, with where each one is', async () => {
    await setup(SOME);
    expect(rows()).toEqual([
      'Make the bedEvery day',
      'Call momToday',
      'Book flightsSat, Dec 19',
      'Learn potterySomeday',
    ]);
    expect(screen.getByRole('status')).toHaveTextContent('4 cards');
    expect(screen.getByRole('link', { name: /Call mom/ })).toHaveAttribute(
      'href',
      hrefForCard('c0'),
    );
  });

  it('searches titles and notes', async () => {
    await setup(SOME);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search cards' }), 'POTT');
    expect(rows()).toEqual(['Learn potterySomeday']);
  });

  it('filters by type; the chip fills in and its ✕ clears it', async () => {
    await setup(SOME);
    await pick('Type', 'Idea');
    expect(rows()).toEqual(['Learn potterySomeday']);
    expect(screen.getByRole('button', { name: /^Type: Idea/ })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Clear Type' }));
    expect(rows()).toHaveLength(4);
  });

  it('shows done cards when picked in Status, and finds them by their notes', async () => {
    await setup(SOME);
    await pick('Status', 'Done');
    expect(rows()).toContain('Bought milkDone');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search cards' }), 'oat');
    expect(rows()).toEqual(['Bought milkDone']);
  });

  it('filters by due and folder, and sorts', async () => {
    await setup(SOME);
    await pick('Due', 'Today');
    expect(rows()).toEqual(['Make the bedEvery day', 'Call momToday']);
    await userEvent.click(screen.getByRole('button', { name: 'Clear Due' }));
    await pick('Folder', 'Someday');
    expect(rows()).toEqual(['Learn potterySomeday']);
    await userEvent.click(screen.getByRole('button', { name: 'Clear Folder' }));
    await pick('Sort', 'Title A–Z');
    expect(rows()[0]).toBe('Book flightsSat, Dec 19');
    expect(screen.getByRole('button', { name: /^Sort: Title A–Z/ })).toBeVisible();
  });

  it('says when nothing matches, and clears search and filters', async () => {
    await setup(SOME);
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search cards' }), 'zzz');
    expect(screen.getByText('No cards match.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Clear search and filters' }));
    expect(rows()).toHaveLength(4);
    expect(screen.getByRole('searchbox', { name: 'Search cards' })).toHaveValue('');
  });

  it('says so when there are no cards yet', async () => {
    await setup([]);
    expect(screen.getByText('No cards yet.')).toBeVisible();
  });

  it('closes a chip’s menu with Escape or a tap outside', async () => {
    await setup(SOME);
    await userEvent.click(screen.getByRole('button', { name: /^Type/ }));
    expect(screen.getByRole('dialog', { name: 'Type' })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Type' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^Due/ }));
    await userEvent.click(screen.getByRole('heading', { name: 'Cards' }));
    expect(screen.queryByRole('dialog', { name: 'Due' })).not.toBeInTheDocument();
  });

  it('shows a grid of card faces when picked, and remembers it', async () => {
    const { store } = await setup(SOME);
    await userEvent.click(screen.getByRole('button', { name: 'Grid' }));
    expect(store.getState().settings.cardsView).toBe('cards');
    const grid = await screen.findByRole('list', { name: 'Cards' });
    expect(within(grid).getAllByRole('article')).toHaveLength(4);
    expect(screen.getByRole('link', { name: 'Open Learn pottery' })).toHaveAttribute(
      'href',
      hrefForCard('c2'),
    );
  });

  it('filters by zone and shows the zone under the type on card faces (part 8.3)', async () => {
    await setup(
      [{ title: 'Mop', categoryId: 'oneTime', tabId: 'someday', zoneId: 'z1' }, ...SOME],
      [{ ...createZone({ name: 'Kitchen' }, testCtx()), id: 'z1' }],
    );
    await pick('Zone', 'Kitchen');
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toContain('Mop');
    await userEvent.click(screen.getByRole('button', { name: 'Grid' }));
    const face = within(await screen.findByRole('list', { name: 'Cards' })).getByRole('article');
    expect(within(face).getByText('Kitchen')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Clear Zone' }));
    expect(
      within(screen.getByRole('list', { name: 'Cards' })).getAllByRole('article'),
    ).toHaveLength(5);
  });
});
