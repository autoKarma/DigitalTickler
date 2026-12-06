import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createCard, createZone } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testStore } from '../../test/store';
import ZonePage from './ZonePage';

type Setup = Awaited<ReturnType<typeof testStore>>;

async function open(hash: string, setup?: (t: Setup) => Promise<void>) {
  const t = await testStore({ firstRunDone: true });
  await setup?.(t);
  await t.store.getState().load();
  window.location.hash = hash;
  render(
    <StoreProvider store={t.store}>
      <ZonePage />
      <StoreToast />
    </StoreProvider>,
  );
  return t;
}

const tasks = () => screen.getByRole('group', { name: 'Tasks' });

afterEach(() => {
  window.location.hash = '';
});

describe('ZonePage (part 8.2, D-163)', () => {
  it('starts a new zone with its name, then lets tasks be typed one after another', async () => {
    const { repos } = await open('#/zone/new');
    expect(screen.getByRole('heading', { level: 1, name: 'New zone' })).toBeVisible();
    const name = screen.getByRole('textbox', { name: 'Name' });
    expect(name).toHaveFocus();
    expect(within(tasks()).getByRole('textbox', { name: 'New task' })).toBeDisabled();

    await userEvent.type(name, 'Kitchen{Enter}');
    await waitFor(() => {
      expect(window.location.hash).toMatch(/^#\/zone\/(?!new)/);
    });
    await userEvent.keyboard('Wipe counters{Enter}Mop{Enter}');
    expect(within(tasks()).getByRole('textbox', { name: 'New task' })).toHaveFocus();
    await waitFor(async () => {
      const [zone] = await repos.zones.list();
      expect(zone?.name).toBe('Kitchen');
      expect(zone?.tasks.map((t) => [t.title, t.frequency])).toEqual([
        ['Wipe counters', 'weekly'],
        ['Mop', 'weekly'],
      ]);
    });
  });

  async function kitchen() {
    let ids = { zone: '', card: '' };
    const t = await open('', async ({ repos, ctx }) => {
      const zone = createZone({ name: 'Kitchen' }, ctx);
      const card = createCard(
        {
          categoryId: 'oneTime',
          title: 'Wipe counters',
          status: 'active',
          tabId: 'someday',
          zoneId: zone.id,
        },
        ctx,
      );
      await repos.cards.save(card);
      await repos.zones.save({
        ...zone,
        tasks: [
          { id: 'a', title: 'Wipe counters', frequency: 'daily', cardId: card.id },
          { id: 'b', title: 'Mop', frequency: 'weekly', cardId: null },
        ],
      });
      ids = { zone: zone.id, card: card.id };
    });
    act(() => {
      window.location.hash = `#/zone/${ids.zone}`;
    });
    return { ...t, ids };
  }

  it('shows each task with how often and whether it has a card', async () => {
    const { ids } = await kitchen();
    expect(await screen.findByRole('heading', { level: 1, name: 'Zone' })).toBeVisible();
    expect(within(tasks()).getByRole('textbox', { name: 'Task 1' })).toHaveValue('Wipe counters');
    expect(
      within(tasks())
        .getByRole('radiogroup', { name: 'How often: “Wipe counters”' })
        .querySelector('[aria-checked="true"]'),
    ).toHaveAccessibleName('Daily');
    expect(
      within(tasks()).getByRole('link', { name: 'Open the card “Wipe counters”' }),
    ).toHaveAttribute('href', `#/card/${ids.card}`);
    expect(within(tasks()).getByRole('img', { name: 'No card yet' })).toBeVisible();
  });

  it('changes how often with D / W / M, and saves it', async () => {
    const { repos, ids } = await kitchen();
    await screen.findByRole('heading', { level: 1, name: 'Zone' });
    await userEvent.click(
      within(within(tasks()).getByRole('radiogroup', { name: 'How often: “Mop”' })).getByRole(
        'radio',
        { name: 'Monthly' },
      ),
    );
    await waitFor(async () => {
      expect((await repos.zones.get(ids.zone))?.tasks[1]?.frequency).toBe('monthly');
    });
  });

  it('renames the card when its task is renamed', async () => {
    const { repos, ids } = await kitchen();
    const task = await within(await screen.findByRole('group', { name: 'Tasks' })).findByRole(
      'textbox',
      { name: 'Task 1' },
    );
    await userEvent.clear(task);
    await userEvent.type(task, 'Wipe the counters');
    await userEvent.tab();
    await waitFor(async () => {
      expect((await repos.cards.get(ids.card))?.title).toBe('Wipe the counters');
    });
  });

  it('removes a task with Undo, letting its card go and taking it back', async () => {
    const { repos, ids } = await kitchen();
    await screen.findByRole('heading', { level: 1, name: 'Zone' });
    await userEvent.click(within(tasks()).getByRole('button', { name: 'Remove “Wipe counters”' }));
    expect(within(tasks()).getByRole('textbox', { name: 'Task 1' })).toHaveValue('Mop');
    await waitFor(async () => {
      expect((await repos.cards.get(ids.card))?.zoneId).toBeNull();
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect((await repos.zones.get(ids.zone))?.tasks.map((t) => t.id)).toEqual(['a', 'b']);
      expect((await repos.cards.get(ids.card))?.zoneId).toBe(ids.zone);
    });
  });

  it('keeps the last name when the name is emptied', async () => {
    const { repos, ids } = await kitchen();
    const name = await screen.findByRole('textbox', { name: 'Name' });
    await userEvent.clear(name);
    await userEvent.tab();
    expect(name).toHaveValue('Kitchen');
    expect((await repos.zones.get(ids.zone))?.name).toBe('Kitchen');
  });

  it('says so when the zone is gone', async () => {
    await open('#/zone/nope');
    expect(screen.getByRole('heading', { level: 1, name: 'Zone not found' })).toBeVisible();
  });

  it('offers Create cards for the tasks without one, opening the review (part 8.3)', async () => {
    const { ids } = await kitchen();
    const create = await screen.findByRole('button', { name: 'Create 1 card' });
    expect(screen.getByText('You’ll see where each card goes before it’s filed.')).toBeVisible();
    await userEvent.click(create);
    expect(window.location.hash).toBe(`#/zone/${ids.zone}/review`);
  });

  it('turns Create cards off when every task has a card, or there are none', async () => {
    await open('#/zone/new');
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Car');
    expect(await screen.findByRole('button', { name: 'Create cards' })).toBeDisabled();
    expect(screen.getByText('Add tasks, then make a card for each.')).toBeVisible();
    await userEvent.click(within(tasks()).getByRole('textbox', { name: 'New task' }));
    await userEvent.keyboard('Wash');
    expect(screen.getByRole('button', { name: 'Create 1 card' })).toBeEnabled();
  });

  it('says every task has a card once they all do', async () => {
    const { store, ids } = await kitchen();
    await act(() =>
      store.getState().updateZone(ids.zone, (z) => ({
        ...z,
        tasks: z.tasks.filter((t) => t.cardId !== null),
      })),
    );
    expect(await screen.findByText('Every task has a card.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Create cards' })).toBeDisabled();
  });
});
