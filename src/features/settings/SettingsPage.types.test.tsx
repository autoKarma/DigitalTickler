import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { createCard, createCustomCategory, type Card, type Category } from '@domain/model';
import { StoreProvider } from '@state/index';
import { StoreToast } from '@app/shell/StoreToast';
import { testStore } from '../../test/store';
import SettingsPage from './SettingsPage';

async function open(
  build: (ctx: Awaited<ReturnType<typeof testStore>>['ctx']) => {
    categories?: Category[];
    cards?: Card[];
  } = () => ({}),
  settings: Parameters<typeof testStore>[0] = {},
) {
  const { store, repos, ctx } = await testStore({ firstRunDone: true, ...settings });
  const { categories = [], cards = [] } = build(ctx);
  for (const category of categories) await repos.categories.save(category);
  await repos.cards.saveMany(cards);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <SettingsPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, section: screen.getByRole('region', { name: 'Card types' }) };
}

const row = (section: HTMLElement, name: string) =>
  within(section).getByRole('button', { name: new RegExp(`^${name}`) });
const dialog = () => screen.getByRole('dialog');

describe('Card types in Settings (part 7.3b)', () => {
  it('lists the five built-in types', async () => {
    const { section } = await open();
    expect(
      within(section)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      'DailyBuilt-in',
      'RecurringBuilt-in',
      'One-timeBuilt-in',
      'IdeaBuilt-in',
      'ProjectBuilt-in',
    ]);
  });

  it('changes a built-in type’s color and Recurring’s default frequency, without a name field', async () => {
    const { section, repos } = await open();
    await userEvent.click(row(section, 'Recurring'));
    expect(dialog()).toHaveAccessibleName('Recurring cards');
    expect(within(dialog()).queryByRole('textbox', { name: 'Name' })).toBeNull();
    expect(within(dialog()).getByRole('radio', { name: 'Default' })).toBeChecked();
    await userEvent.click(within(dialog()).getByRole('radio', { name: 'Seafoam' }));
    await userEvent.selectOptions(
      within(dialog()).getByRole('combobox', { name: 'New cards repeat' }),
      'Every week',
    );
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      expect(await repos.categories.get('recurring')).toMatchObject({
        defaultFrequency: 'weekly',
      });
    });
    expect((await repos.categories.get('recurring'))?.color).not.toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(row(section, 'Recurring')).toHaveTextContent('new cards: Every week');
  });

  it('says how many cards keep their own color (D-141)', async () => {
    const { section } = await open((ctx) => ({
      cards: [
        createCard({ categoryId: 'daily', title: 'A', status: 'active', color: '#5359b8' }, ctx),
        createCard({ categoryId: 'daily', title: 'B', status: 'active' }, ctx),
      ],
    }));
    await userEvent.click(row(section, 'Daily'));
    expect(dialog()).toHaveTextContent('1 card of this type has its own color and keeps it.');
  });

  it('adds a type of the user’s own that works like Recurring', async () => {
    const { section, store } = await open();
    await userEvent.click(within(section).getByRole('button', { name: '+ Add a card type' }));
    expect(dialog()).toHaveAccessibleName('New card type');
    // A color is picked already; there is no Default for a type of the user's own.
    expect(within(dialog()).queryByRole('radio', { name: 'Default' })).toBeNull();
    expect(
      within(dialog())
        .getAllByRole<HTMLInputElement>('radio')
        .some((r) => r.checked),
    ).toBe(true);
    await userEvent.type(within(dialog()).getByRole('textbox', { name: 'Name' }), 'Chores');
    await userEvent.selectOptions(
      within(dialog()).getByRole('combobox', { name: 'Works like' }),
      'Recurring',
    );
    await userEvent.selectOptions(
      within(dialog()).getByRole('combobox', { name: 'New cards repeat' }),
      'Every month',
    );
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Add type' }));
    await waitFor(() => {
      expect(store.getState().categories.at(-1)).toMatchObject({
        name: 'Chores',
        kind: 'recurring',
        defaultFrequency: 'monthly',
      });
    });
    expect(row(section, 'Chores')).toHaveTextContent(
      'Works like Recurring · new cards: Every month',
    );
  });

  it('shows what is wrong with the name and keeps the sheet open', async () => {
    const { section } = await open();
    await userEvent.click(within(section).getByRole('button', { name: '+ Add a card type' }));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Add type' }));
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent('Give the type a name.');
    await userEvent.type(within(dialog()).getByRole('textbox', { name: 'Name' }), 'idea');
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Add type' }));
    expect(await within(dialog()).findByRole('alert')).toHaveTextContent(
      'Another type already has that name.',
    );
    expect(within(dialog()).getByRole('textbox', { name: 'Name' })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
  });

  it('deletes a type of the user’s own, moving its cards, with Undo (D-154)', async () => {
    let errands: Category | undefined;
    let card: Card | undefined;
    const { section, store } = await open((ctx) => {
      errands = createCustomCategory(
        { name: 'Errands', kind: 'oneTime', color: '#ffd8b0', order: 5 },
        ctx,
      );
      card = createCard(
        { categoryId: errands.id, title: 'Post office', status: 'active', tabId: 'someday' },
        ctx,
      );
      return { categories: [errands], cards: [card] };
    });
    await userEvent.click(row(section, 'Errands'));
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Delete this type…' }));
    expect(dialog()).toHaveTextContent('1 card is Errands. Move it to:');
    expect(within(dialog()).getByRole('combobox', { name: /Move it to/ })).toHaveDisplayValue(
      'One-time',
    );
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Delete and move 1 card' }));
    expect(await screen.findByText('Deleted “Errands”. Moved 1 card to One-time.')).toBeVisible();
    expect(within(section).queryByRole('button', { name: /^Errands/ })).toBeNull();
    expect(store.getState().cards.find((c) => c.id === card?.id)?.categoryId).toBe('oneTime');

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await within(section).findByRole('button', { name: /^Errands/ })).toBeVisible();
    expect(store.getState().cards.find((c) => c.id === card?.id)?.categoryId).toBe(errands?.id);
  });

  it('built-in types can’t be deleted', async () => {
    const { section } = await open();
    await userEvent.click(row(section, 'Idea'));
    expect(within(dialog()).queryByRole('button', { name: /Delete/ })).toBeNull();
  });
});

describe('Tab colors in Settings (part 7.3b)', () => {
  it('sets a tab color at once and back to Default', async () => {
    const { repos } = await open();
    const section = screen.getByRole('region', { name: 'Tab colors' });
    expect(
      within(section)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['Days of the weekDefault', 'Future datesDefault', 'ArchiveDefault']);
    await userEvent.click(within(section).getByRole('button', { name: /^Future dates/ }));
    await userEvent.click(within(dialog()).getByRole('radio', { name: 'Mint' }));
    await waitFor(async () => {
      expect((await repos.settings.get()).tabColors).toEqual({ future: '#d6eed3' });
    });
    expect(within(section).getByRole('button', { name: /^Future dates/ })).toHaveTextContent(
      'Your color',
    );
    await userEvent.click(within(dialog()).getByRole('radio', { name: 'Default' }));
    await waitFor(async () => {
      expect((await repos.settings.get()).tabColors).toEqual({});
    });
    await userEvent.click(within(dialog()).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('offers the Weekly tab color in the Daily / Weekly / Monthly mode only (D-173)', async () => {
    await open(undefined, { mode: 'broad' });
    const section = screen.getByRole('region', { name: 'Tab colors' });
    expect(
      within(section)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      'Days of the weekDefault',
      'WeeklyDefault',
      'Future datesDefault',
      'ArchiveDefault',
    ]);
  });
});
