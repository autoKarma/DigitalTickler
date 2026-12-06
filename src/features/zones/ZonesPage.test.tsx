import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createCard, createZone } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testStore } from '../../test/store';
import ZonesPage from './ZonesPage';

type Setup = Awaited<ReturnType<typeof testStore>>;

async function open(setup?: (repos: Setup['repos'], ctx: Setup['ctx']) => Promise<void>) {
  const { store, repos, ctx } = await testStore({ firstRunDone: true });
  await setup?.(repos, ctx);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <ZonesPage />
    </StoreProvider>,
  );
  return { ctx };
}

describe('ZonesPage (part 8.1)', () => {
  it('explains zones when there are none, with a way back to Cards/Zones', async () => {
    await open();
    expect(screen.getByRole('heading', { level: 1, name: 'Zones' })).toBeVisible();
    expect(screen.getByText('No zones yet.')).toBeVisible();
    expect(screen.getByText(/A zone is a list of tasks for one area or group/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Cards/Zones' })).toHaveAttribute('href', '#/cards');
    expect(screen.getByRole('link', { name: '+ New zone' })).toHaveAttribute('href', '#/zone/new');
  });

  it('lists the zones by name, each with how many tasks have cards', async () => {
    await open(async (repos, ctx) => {
      const card = createCard(
        { categoryId: 'oneTime', title: 'Wipe counters', status: 'active', tabId: 'someday' },
        ctx,
      );
      await repos.cards.save(card);
      const kitchen = createZone({ name: 'Kitchen' }, ctx);
      await repos.zones.save({
        ...kitchen,
        tasks: [
          { id: 't1', title: 'Wipe counters', frequency: 'daily', cardId: card.id },
          { id: 't2', title: 'Mop', frequency: 'weekly', cardId: null },
        ],
      });
      await repos.zones.save(createZone({ name: 'Garage', color: '#cfe8d8' }, ctx));
    });
    const rows = within(screen.getByRole('list', { name: 'Zones' })).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual([
      'GarageNo tasks yet',
      'Kitchen2 tasks, 1 with a card',
    ]);
    // Each row opens its zone (part 8.2).
    const kitchenRow = rows[1];
    if (!kitchenRow) throw new Error('no Kitchen row');
    expect(within(kitchenRow).getByRole('link')).toHaveAttribute(
      'href',
      expect.stringMatching(/^#\/zone\//),
    );
  });
});
