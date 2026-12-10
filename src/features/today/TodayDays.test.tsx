import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createCard,
  createCompletion,
  localDate as d,
  type CardInput,
  type CompletionRecord,
} from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import { dayTitle, setDayOffset } from './dayPager';
import TodayPage from './TodayPage';

// Swiping between days, with the ‹ › buttons (13.5, D-198, D-200). The test store's clock
// is Thursday, Dec 3 2026, at noon.
const TODAY = d('2026-12-03');

afterEach(() => {
  setDayOffset(0);
  window.location.hash = '';
});

async function setup(cards: Partial<CardInput>[], records: CompletionRecord[] = []) {
  const { store, repos } = await testStore({ firstRunDone: true });
  const saved = cards.map((input, i) => ({
    ...createCard(
      { categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...input },
      testCtx(),
    ),
    id: `c${String(i)}`,
    createdAt: `2026-12-01T0${String(i)}:00:00.000Z`,
  }));
  for (const card of saved) await repos.cards.save(card);
  await repos.completions.saveMany(records);
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <TodayPage />
    </StoreProvider>,
  );
  return { store };
}

const heading = () => screen.getByRole('heading', { level: 1 });
const previous = () => screen.getByRole('button', { name: /^Previous day/ });
const next = () => screen.getByRole('button', { name: /^Next day/ });

function mark(cardId: string, date: string, outcome: 'completed' | 'skipped', at: string) {
  return createCompletion(
    { cardId, date: d(date), outcome },
    { newId: () => `${cardId}-${at}`, clock: { now: () => new Date(at) } },
  );
}

describe('dayTitle', () => {
  it('names the days near today, and the weekday further off', () => {
    expect(dayTitle(0, TODAY, 'en-US')).toBe('Today');
    expect(dayTitle(-1, d('2026-12-02'), 'en-US')).toBe('Yesterday');
    expect(dayTitle(1, d('2026-12-04'), 'en-US')).toBe('Tomorrow');
    expect(dayTitle(2, d('2026-12-05'), 'en-US')).toBe('Saturday');
    expect(dayTitle(-7, d('2026-11-26'), 'en-US')).toBe('Last Thursday');
    expect(dayTitle(7, d('2026-12-10'), 'en-US')).toBe('Next Thursday');
  });
});

describe('Today, the days before and after (13.5)', () => {
  it('› shows tomorrow’s cards, without daily cards; Today comes back', async () => {
    const user = userEvent.setup();
    await setup([
      { title: 'Call mom', dueDate: TODAY },
      { title: 'Dentist', dueDate: d('2026-12-04') },
      { title: 'Water plants', categoryId: 'daily', filedOn: d('2026-12-01') },
    ]);
    expect(next()).toHaveAccessibleName('Next day: Tomorrow');
    await user.click(next());
    expect(heading()).toHaveTextContent('Tomorrow');
    expect(screen.getByText('Friday, December 4')).toBeVisible();
    const list = screen.getByRole('list', { name: 'Cards on this day' });
    expect(
      within(list)
        .getAllByRole('article')
        .map((a) => within(a).getByRole('heading').textContent),
    ).toEqual(['Dentist']);
    // Read-only in this part: the halves are off, the pencil opens the card.
    expect(within(list).getByRole('button', { name: 'Done: Dentist' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Today' }));
    expect(heading()).toHaveTextContent('Today');
    expect(screen.getByRole('list', { name: 'Today’s cards' })).toBeVisible();
  });

  it('says so when nothing comes up on a day', async () => {
    const user = userEvent.setup();
    await setup([{ title: 'Call mom', dueDate: TODAY }]);
    await user.click(next());
    expect(screen.getByText('Nothing comes up on this day.')).toBeVisible();
  });

  it('‹ shows what was done, skipped and left unmarked yesterday', async () => {
    const user = userEvent.setup();
    await setup(
      [
        { title: 'Water plants', categoryId: 'daily', filedOn: d('2026-11-20') },
        { title: 'Make bed', categoryId: 'daily', filedOn: d('2026-11-20') },
        { title: 'Stretch', categoryId: 'daily', filedOn: d('2026-11-20') },
        {
          title: 'Pay rent',
          status: 'done',
          dueDate: d('2026-12-02'),
          doneAt: '2026-12-02T09:00:00.000Z',
        },
      ],
      // The cards' ids are c0 to c3, in the order given.
      [
        mark('c0', '2026-12-02', 'completed', '2026-12-02T08:00:00Z'),
        mark('c3', '2026-12-02', 'completed', '2026-12-02T09:00:00Z'),
        mark('c1', '2026-12-02', 'skipped', '2026-12-02T10:00:00Z'),
      ],
    );
    expect(previous()).toHaveAccessibleName('Previous day: Yesterday');
    await user.click(previous());
    expect(heading()).toHaveTextContent('Yesterday');
    const names = (section: string) =>
      within(screen.getByRole('region', { name: section }))
        .queryAllByRole('button')
        .map((b) => b.getAttribute('aria-label'));
    expect(names('Done')).toEqual(['Water plants', 'Pay rent']);
    expect(names('Skipped')).toEqual(['Make bed']);
    expect(names('Not marked')).toEqual(['Stretch']);
    // Tapping a card opens it.
    await user.click(screen.getByRole('button', { name: 'Pay rent' }));
    expect(window.location.hash).toBe('#/card/c3');
  });

  it('goes a week back and a week ahead, no further', async () => {
    const user = userEvent.setup();
    await setup([]);
    for (let i = 0; i < 7; i += 1) await user.click(next());
    expect(heading()).toHaveTextContent('Next Thursday');
    expect(next()).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Today' }));
    for (let i = 0; i < 7; i += 1) await user.click(previous());
    expect(heading()).toHaveTextContent('Last Thursday');
    expect(screen.getByText('Thursday, November 26')).toBeVisible();
    expect(previous()).toBeDisabled();
  });

  it('keeps the day shown when the screen opens again (a card opened and closed)', async () => {
    const user = userEvent.setup();
    await setup([]);
    await user.click(next());
    setDayOffset(2);
    expect(await screen.findByRole('heading', { level: 1, name: 'Saturday' })).toBeVisible();
  });
});
