import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { createZone } from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import { PackList } from './PackList';

type Repos = Awaited<ReturnType<typeof testStore>>['repos'];

async function setup(prepare?: (repos: Repos) => Promise<void>) {
  const env = await testStore({ firstRunDone: true });
  if (prepare) await prepare(env.repos);
  await env.store.getState().load();
  render(
    <StoreProvider store={env.store}>
      <PackList />
      <StoreToast />
    </StoreProvider>,
  );
  return env;
}

const open = async (name: string) => {
  await userEvent.click(screen.getByRole('button', { name: `Look inside “${name}”` }));
  return screen.getByRole('dialog', { name });
};

describe('starter packs (part 11.5, D-187)', () => {
  it('lists the four packs', async () => {
    await setup();
    expect(
      screen
        .getAllByRole('listitem')
        .map((li) => within(li).getByRole('button').getAttribute('aria-label')),
    ).toEqual([
      'Look inside “Up and dressed”',
      'Look inside “Evening wind-down”',
      'Look inside “Room lists”',
      'Look inside “Basic week plan”',
    ]);
  });

  it('shows a routine pack’s items ticked; untick one and add the rest, with Undo', async () => {
    const { repos } = await setup();
    const dialog = await open('Up and dressed');
    expect(within(dialog).getByText(/in a routine, “Up and dressed”, in Morning/)).toBeVisible();
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Eat breakfast' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add 4' }));
    expect(await screen.findByText('Added “Up and dressed”')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect((await repos.cards.list()).map((c) => c.title).sort()).toEqual([
      'Get dressed, down to your shoes',
      'Get up before everyone else',
      'Look over today’s cards',
      'Make the bed',
    ]);
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => {
      expect(await repos.cards.list()).toEqual([]);
    });
  });

  it('Cancel adds nothing; with nothing ticked, Add is off', async () => {
    const { repos } = await setup();
    let dialog = await open('Evening wind-down');
    for (const box of within(dialog).getAllByRole('checkbox')) await userEvent.click(box);
    expect(within(dialog).getByRole('button', { name: 'Add' })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    dialog = await open('Evening wind-down');
    expect(within(dialog).getByRole('button', { name: 'Add 4' })).toBeEnabled();
    expect(await repos.cards.list()).toEqual([]);
  });

  it('room lists: a zone the user already has starts unticked, with a note', async () => {
    const { repos } = await setup(async (r) => {
      await r.zones.save(createZone({ name: 'Kitchen' }, testCtx()));
    });
    const dialog = await open('Room lists');
    const kitchen = within(dialog).getByRole('group', { name: 'Kitchen' });
    expect(within(kitchen).getByText('You already have a zone called “Kitchen”.')).toBeVisible();
    expect(within(kitchen).getByRole('checkbox', { name: /Wash the dishes/ })).not.toBeChecked();
    expect(within(dialog).getByRole('checkbox', { name: /^Wipe the sink/ })).toBeChecked();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add 12' }));
    await waitFor(async () => {
      expect((await repos.zones.list()).map((z) => z.name).sort()).toEqual([
        'Bathroom',
        'Bedroom',
        'Kitchen',
        'Living room',
      ]);
    });
  });

  it('the week plan: pick a day for a job, and skip the meal plan with one tick', async () => {
    const { repos } = await setup();
    const dialog = await open('Basic week plan');
    const laundry = within(dialog).getByRole('combobox', { name: 'Day for Laundry' });
    expect(laundry).toHaveDisplayValue('Monday');
    await userEvent.selectOptions(laundry, 'Wednesday');
    const meals = within(dialog).getByRole('group', { name: 'Meals' });
    expect(within(meals).getAllByRole('combobox')).toHaveLength(7);
    await userEvent.click(
      within(meals).getByRole('checkbox', { name: 'Add a meal plan to “Plan meals”' }),
    );
    expect(within(meals).queryAllByRole('combobox')).toHaveLength(0);
    // Without Plan meals there is no meal plan to add.
    await userEvent.click(within(dialog).getByRole('checkbox', { name: 'Plan meals' }));
    expect(within(dialog).queryByRole('group', { name: 'Meals' })).toBeNull();
    expect(within(dialog).getByRole('combobox', { name: 'Day for Plan meals' })).toBeDisabled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add 4' }));
    await waitFor(async () => {
      expect(await repos.cards.list()).toHaveLength(4);
    });
    const cards = await repos.cards.list();
    expect(cards.find((c) => c.title === 'Laundry')?.recurrence?.byWeekday).toEqual([3]);
  });

  it('the week plan’s meals go on Plan meals', async () => {
    const { repos } = await setup();
    const dialog = await open('Basic week plan');
    const meals = within(dialog).getByRole('group', { name: 'Meals' });
    await userEvent.selectOptions(
      within(meals).getByRole('combobox', { name: 'Monday' }),
      'Elaborate',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add 5' }));
    await waitFor(async () => {
      expect(await repos.cards.list()).toHaveLength(5);
    });
    const plan = (await repos.cards.list()).find((c) => c.title === 'Plan meals');
    expect(plan?.details.map((b) => (b.type === 'text' ? b.text : ''))).toContain(
      'Monday: Elaborate',
    );
  });
});
