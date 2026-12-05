import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import {
  createCard,
  createCompletion,
  createRoutine,
  localDate,
  type Card,
  type CompletionOutcome,
  type CompletionRecord,
  type Settings,
} from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import TodayPage from './TodayPage';

afterEach(() => {
  window.location.hash = '';
});

/** Today with a "Morning" routine of these items, and one daily card of its own. */
async function setup(
  titles: string[],
  settings: Partial<Settings> = {},
  history: (items: Card[]) => CompletionRecord[] = () => [],
) {
  const { store, repos } = await testStore({ firstRunDone: true, ...settings });
  const ctx = testCtx();
  const items = titles.map((title, i) => ({
    ...createCard({ categoryId: 'daily', title, status: 'active' }, ctx),
    createdAt: `2026-12-01T0${String(i)}:00:00.000Z`,
    filedOn: localDate('2026-12-01'),
  }));
  const loose = {
    ...createCard({ categoryId: 'daily', title: 'Walk the dog', status: 'active' }, ctx),
    createdAt: '2026-12-02T00:00:00.000Z',
  };
  await repos.cards.saveMany([...items, loose]);
  const morning = {
    ...createRoutine({ name: 'Morning', cardIds: items.map((c) => c.id) }, ctx),
    createdAt: '2026-12-01T12:00:00.000Z',
  };
  await repos.routines.save(morning);
  await repos.completions.saveMany(history(items));
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <TodayPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, items, morning };
}

const table = () => screen.getByRole('list', { name: 'Today’s cards' });
const routineCard = () => within(table()).getByRole('article', { name: 'Morning' });
const itemTitles = () =>
  within(screen.getByRole('list', { name: 'Morning items' }))
    .queryAllByRole('button', { name: /^Done: / })
    .map((b) => b.getAttribute('aria-label')?.replace(/^Done: /, ''));

describe('routine cards on Today (part 5.2a)', () => {
  it('shows the routine as one card with a line per item, among the daily cards', async () => {
    await setup(['Make bed', 'Stretch', 'Vitamins']);
    const cards = within(table()).getAllByRole('article');
    expect(cards.map((c) => within(c).getByRole('heading').textContent)).toEqual([
      'Morning',
      'Walk the dog',
    ]);
    expect(itemTitles()).toEqual(['Make bed', 'Stretch', 'Vitamins']);
    expect(within(routineCard()).getAllByRole('button', { name: /^Skip: / })).toHaveLength(3);
  });

  it('ticking an item marks it done today and hides it; Undo brings it back', async () => {
    const { repos, items } = await setup(['Make bed', 'Stretch']);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Make bed' }));
    await waitFor(() => {
      expect(itemTitles()).toEqual(['Stretch']);
    });
    const records = await repos.completions.forCard(items[0]?.id ?? '');
    expect(records.map((r) => r.outcome)).toEqual(['completed']);
    expect(screen.getByText('Done: “Make bed”')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(itemTitles()).toEqual(['Make bed', 'Stretch']);
    });
  });

  it('the skip mark skips just that item for today', async () => {
    const { repos, items } = await setup(['Make bed', 'Stretch']);
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Stretch' }));
    await waitFor(() => {
      expect(itemTitles()).toEqual(['Make bed']);
    });
    const records = await repos.completions.forCard(items[1]?.id ?? '');
    expect(records.map((r) => r.outcome)).toEqual(['skipped']);
  });

  it('the left of the title completes everything; one Undo takes it all back', async () => {
    const { repos, items } = await setup(['Make bed', 'Stretch', 'Vitamins']);
    await userEvent.click(screen.getByRole('button', { name: 'Skip: Stretch' }));
    await waitFor(() => {
      expect(itemTitles()).toEqual(['Make bed', 'Vitamins']);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Done: all of Morning' }));
    expect(await screen.findByText('Done: all of “Morning”')).toBeInTheDocument();
    // All done: the routine leaves an empty slot behind (gaps are on by default).
    expect(within(table()).queryByRole('article', { name: 'Morning' })).not.toBeInTheDocument();
    const outcomes = await Promise.all(
      items.map(async (c) => (await repos.completions.forCard(c.id)).map((r) => r.outcome)),
    );
    expect(outcomes).toEqual([['completed'], ['skipped'], ['completed']]);
    expect(screen.getByRole('button', { name: 'Condense' })).toBeVisible();

    // The earlier toast may still be on its way out.
    const undo = screen.getAllByRole('button', { name: 'Undo' }).at(-1);
    if (!undo) throw new Error('no Undo');
    await userEvent.click(undo);
    await waitFor(() => {
      expect(itemTitles()).toEqual(['Make bed', 'Vitamins']);
    });
  });

  it('the right of the title skips the rest for today', async () => {
    const { repos, items } = await setup(['Make bed', 'Stretch']);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Make bed' }));
    await waitFor(() => {
      expect(itemTitles()).toEqual(['Stretch']);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Skip the rest of Morning' }));
    expect(await screen.findByText('Skipped the rest of “Morning”')).toBeInTheDocument();
    expect(within(table()).queryByRole('article', { name: 'Morning' })).not.toBeInTheDocument();
    expect((await repos.completions.forCard(items[1]?.id ?? '')).map((r) => r.outcome)).toEqual([
      'skipped',
    ]);
  });

  it('grows to two or three slots for longer routines, and shrinks as items are done', async () => {
    // In tests the table is 0 px wide, so cards get their 150 px minimum width (90 px tall):
    // at the medium text size, 1 line fits on one slot, 4 on two and 7 on three.
    await setup(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    const slot = () => routineCard().closest('li');
    expect(slot()).toHaveAttribute('data-span', '3');
    for (const name of ['A', 'B', 'C']) {
      await userEvent.click(screen.getByRole('button', { name: `Done: ${name}` }));
    }
    await waitFor(() => {
      expect(slot()).toHaveAttribute('data-span', '2');
    });
    for (const name of ['D', 'E', 'F']) {
      await userEvent.click(screen.getByRole('button', { name: `Done: ${name}` }));
    }
    await waitFor(() => {
      expect(slot()).toHaveAttribute('data-span', '1');
    });
  });

  it('scrolls inside the card when even three slots aren’t enough', async () => {
    await setup('ABCDEFGHIJKL'.split(''));
    const list = screen.getByRole('list', { name: 'Morning items' });
    expect(list).toHaveAttribute('data-overflowing', 'true');
    expect(routineCard().closest('li')).toHaveAttribute('data-span', '3');
  });

  it('the pencil opens the routine screen', async () => {
    const { morning } = await setup(['Make bed']);
    await userEvent.click(within(routineCard()).getByRole('button', { name: 'Edit Morning' }));
    expect(window.location.hash).toBe(`#/routine/${morning.id}`);
  });

  it('uses the text size from Settings', async () => {
    await setup(['A', 'B', 'C'], { routineTextSize: 'large' });
    expect(routineCard()).toHaveAttribute('data-text', 'large');
    // Larger lines: three items need two slots.
    expect(routineCard().closest('li')).toHaveAttribute('data-span', '2');
  });

  it('follows the card text size when it has no size of its own (D-148)', async () => {
    await setup(['A', 'B', 'C'], { routineTextSize: 'asCards', fontScale: 1.5 });
    expect(routineCard()).toHaveAttribute('data-text', 'asCards');
    expect(routineCard().style.getPropertyValue('--routine-line')).toBe('48px');
    expect(routineCard().style.getPropertyValue('--routine-font')).toBe('1.4063rem');
    // Taller lines than medium (two slots for three items): three slots.
    expect(routineCard().closest('li')).toHaveAttribute('data-span', '3');
  });

  it('at 100% card text takes the room medium does (D-148)', async () => {
    await setup(['A', 'B', 'C'], { routineTextSize: 'asCards', fontScale: 1 });
    expect(routineCard().style.getPropertyValue('--routine-line')).toBe('32px');
    const asCards = routineCard().closest('li')?.getAttribute('data-span');
    cleanup();
    await setup(['A', 'B', 'C'], { routineTextSize: 'medium' });
    expect(routineCard().closest('li')).toHaveAttribute('data-span', asCards ?? 'none');
  });
});

describe('routine metrics (part 5.3)', () => {
  /** Make bed done both days; Stretch done, then skipped. Today is Dec 3. */
  const history = ([bed, stretch]: Card[]) => {
    const ctx = testCtx();
    const rec = (card: Card | undefined, date: string, outcome: CompletionOutcome) =>
      createCompletion({ cardId: card?.id ?? '', date: localDate(date), outcome }, ctx);
    return [
      rec(bed, '2026-12-01', 'completed'),
      rec(bed, '2026-12-02', 'completed'),
      rec(stretch, '2026-12-01', 'completed'),
      rec(stretch, '2026-12-02', 'skipped'),
    ];
  };
  const strip = () =>
    within(routineCard()).getByRole('img', { name: /done, .* skipped, this month/ });
  const squares = () =>
    [...strip().querySelectorAll('[data-state]')].map((el) => el.getAttribute('data-state'));

  it('shows each item’s numbers at the end of its line, and the routine’s at the bottom', async () => {
    await setup(['Make bed', 'Stretch'], {}, history);
    const bed = await screen.findByRole('button', { name: 'Done: Make bed' });
    await waitFor(() => {
      expect(bed).toHaveAccessibleDescription('2 done, 0 skipped, this month');
    });
    expect(bed).toHaveTextContent('2/2');
    expect(screen.getByRole('button', { name: 'Done: Stretch' })).toHaveTextContent('1/2');
    expect(strip()).toHaveAccessibleName('3 done, 1 skipped, this month');
    expect(strip()).toHaveTextContent('3/4');
    // Dec 1 all done, Dec 2 half done, today still to do.
    expect(squares()).toEqual(['completed', 'partial', 'today']);
  });

  it('fills in today’s square as items are ticked', async () => {
    await setup(['Make bed', 'Stretch'], {}, history);
    await waitFor(() => {
      expect(squares()).toHaveLength(3);
    });
    await userEvent.click(screen.getByRole('button', { name: 'Done: Make bed' }));
    await waitFor(() => {
      expect(strip()).toHaveTextContent('4/5');
    });
    const today = strip().querySelectorAll('[data-state]')[2];
    expect(today).toHaveAttribute('data-state', 'partial');
    expect(today).toHaveAttribute('data-open');
    expect(screen.getByRole('button', { name: 'Done: Stretch' })).toHaveTextContent('1/2');
  });

  it('uses the percentage when Settings say so', async () => {
    const metrics = {
      enabled: true,
      resetInterval: 'auto',
      completeColor: null,
      skipColor: null,
      display: 'percent',
    } as const;
    await setup(['Make bed', 'Stretch'], { metrics }, history);
    await waitFor(() => {
      expect(strip()).toHaveTextContent('75%');
    });
    expect(screen.getByRole('button', { name: 'Done: Stretch' })).toHaveTextContent('50%');
  });

  it('a finished routine goes to the pile as a pink card with a white card per item', async () => {
    await setup(['Make bed', 'Stretch', 'Vitamins']);
    await userEvent.click(screen.getByRole('button', { name: 'Done: Make bed' }));
    const pile = await screen.findByRole('region', { name: 'Done today' });
    expect(
      await within(pile).findByRole('img', { name: 'Morning, with 1 more card' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done: all of Morning' }));
    expect(
      await within(pile).findByRole('img', { name: 'Morning, with 3 more cards' }),
    ).toBeInTheDocument();
    expect(within(pile).getByText('3 done')).toBeInTheDocument();
    // The loose daily card is still a card of its own.
    await userEvent.click(screen.getByRole('button', { name: /^Done: Walk the dog/ }));
    expect(await within(pile).findByRole('img', { name: 'Walk the dog' })).toBeInTheDocument();
  });

  it('skipped items stack under the routine in the skipped pile', async () => {
    await setup(['Make bed', 'Stretch']);
    await userEvent.click(screen.getByRole('button', { name: 'Skip the rest of Morning' }));
    const pile = await screen.findByRole('region', { name: 'Skipped today' });
    expect(
      await within(pile).findByRole('img', { name: 'Morning, with 2 more cards' }),
    ).toBeInTheDocument();
  });
});
