import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { StoreToast } from '@app/shell/StoreToast';
import { fixedClock } from '@domain/clock';
import {
  createCard,
  createCompletion,
  localDate as d,
  sequentialIds,
  type CardInput,
} from '@domain/model';
import { StoreProvider } from '@state/index';
import { testCtx } from '../../test/db';
import { testStore } from '../../test/store';
import ReviewPage from './ReviewPage';

afterEach(() => {
  window.location.hash = '';
});

async function setup(cards: Partial<CardInput>[], now: string, reviewDoneOn?: string) {
  const { store, repos } = await testStore({ firstRunDone: true }, now);
  await repos.cards.saveMany(
    cards.map((input, i) => ({
      ...createCard(
        {
          categoryId: 'oneTime',
          title: `Card ${String(i)}`,
          status: 'active',
          filedOn: d('2026-11-01'),
          ...input,
        },
        testCtx(),
      ),
      id: `c${String(i)}`,
    })),
  );
  await repos.meta.setLastOpened(d(now.slice(0, 10)));
  if (reviewDoneOn) await repos.meta.setReviewDoneOn(d(reviewDoneOn));
  await store.getState().load();
  render(
    <StoreProvider store={store}>
      <ReviewPage />
      <StoreToast />
    </StoreProvider>,
  );
  return { store, repos, user: userEvent.setup() };
}

const SUNDAY = '2026-12-06T10:00:00';
const section = (name: string) => screen.getByRole('region', { name });
const cardButton = (title: string) =>
  screen.getByRole('button', { name: `“${title}”: move or edit` });
const sectionTitles = () => screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);

describe('Weekly review page (WL 8.9, parts 9.1–9.2)', () => {
  it('shows Next week and This month mid-month, with their cards; only Next week skips', async () => {
    await setup(
      [
        { title: 'Call the plumber', tabId: 'nextWeek' },
        { title: 'Plan a party', categoryId: 'idea', tabId: 'thisMonth' },
        { title: 'Someday thing', tabId: 'someday' },
      ],
      SUNDAY,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Weekly review' })).toBeVisible();
    expect(sectionTitles()).toEqual(['Next week', 'This month']);
    expect(within(section('Next week')).getByText('Cards left here get a skip.')).toBeVisible();
    expect(within(section('This month')).getByText('1 card')).toBeVisible();
    expect(within(section('This month')).queryByText(/get a skip/)).toBeNull();
    expect(screen.queryByText('Someday thing')).toBeNull();
    expect(screen.getByRole('button', { name: 'Finish review' })).toBeVisible();
  });

  it("at the month's last review, adds Next month and the coming season, and This month skips", async () => {
    await setup(
      [
        { tabId: 'thisMonth' },
        { title: 'January thing', tabId: 'nextMonth' },
        { title: 'Winter thing', tabId: 'winter' },
      ],
      '2026-12-27T10:00:00',
    );
    expect(sectionTitles()).toEqual(['This month', 'Next month', 'Winter']);
    expect(within(section('This month')).getByText('Cards left here get a skip.')).toBeVisible();
  });

  it('says how many get a skip when only some do (dated cards move on by date)', async () => {
    await setup(
      [{ tabId: 'nextWeek' }, { tabId: 'nextWeek' }, { dueDate: d('2026-12-15') }],
      SUNDAY,
    );
    expect(within(section('Next week')).getByText('2 cards left here get a skip.')).toBeVisible();
  });

  it('the mini tab on the left folds a section away and back', async () => {
    const { user } = await setup([{ title: 'Call the plumber', tabId: 'nextWeek' }], SUNDAY);
    const tab = screen.getByRole('button', { name: 'Next week, 1 card' });
    expect(tab).toHaveAttribute('aria-expanded', 'true');
    await user.click(tab);
    expect(tab).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: /Call the plumber/ })).toBeNull();
    await user.click(tab);
    expect(cardButton('Call the plumber')).toBeVisible();
  });

  it('tap a card and a folder: it is moved at once, listed as moved, and Undo takes it back', async () => {
    const { user, repos } = await setup(
      [
        { title: 'Call the plumber', tabId: 'nextWeek' },
        { title: 'Other', tabId: 'nextWeek' },
      ],
      SUNDAY,
    );
    await user.click(cardButton('Call the plumber'));
    const menu = screen.getByRole('dialog', { name: 'Move “Call the plumber” to…' });
    await user.click(within(menu).getByRole('button', { name: 'File in Someday' }));
    expect(await screen.findByText('Moved “Call the plumber” → Someday')).toBeVisible();
    expect((await repos.cards.get('c0'))?.tabId).toBe('someday');
    const moved = await screen.findByRole('region', { name: 'Moved this review' });
    expect(within(moved).getByRole('button', { name: /Call the plumber/ })).toBeVisible();
    expect(within(moved).getByText('→ Someday')).toBeInTheDocument();
    expect(within(section('Next week')).getByText('1 card')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Undo' }));
    expect(await within(section('Next week')).findByText('2 cards')).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Moved this review' })).toBeNull();
  });

  it('the menu’s Edit card opens the card in the editor', async () => {
    const { user } = await setup([{ title: 'Call the plumber', tabId: 'nextWeek' }], SUNDAY);
    await user.click(cardButton('Call the plumber'));
    await user.click(screen.getByRole('button', { name: 'Edit card' }));
    expect(window.location.hash).toBe('#/card/c0');
  });

  it('Finish gives the skips and shows what the review did', async () => {
    const { user, repos } = await setup(
      [
        { title: 'Call the plumber', tabId: 'nextWeek' },
        { title: 'Book a trip', tabId: 'nextWeek' },
        { title: 'Plan a party', tabId: 'thisMonth' },
      ],
      SUNDAY,
    );
    await user.click(cardButton('Book a trip'));
    await user.click(screen.getByRole('button', { name: 'File in Someday' }));
    // The move is saved first (on a slow runner, Finish could otherwise come before it).
    await screen.findByRole('region', { name: 'Moved this review' });
    await user.click(screen.getByRole('button', { name: 'Finish review' }));
    const done = await screen.findByRole('region', { name: 'Review done' });
    expect(within(done).getByText('1 card got a skip:')).toBeVisible();
    expect(within(done).getByRole('img', { name: 'Call the plumber' })).toBeVisible();
    expect(within(done).getByText('1 card stays where it was. 1 card was moved.')).toBeVisible();
    expect(within(done).getByRole('link', { name: 'Back to Today' })).toHaveAttribute('href', '#/');
    const records = await repos.completions.onDate(d('2026-12-06'));
    expect(records.map((r) => [r.cardId, r.outcome])).toEqual([['c0', 'skipped']]);
  });

  it('a card whose third skip came from the review is marked, with Break it up (D-170)', async () => {
    const { user, repos } = await setup(
      [
        { title: 'Do taxes', tabId: 'nextWeek' },
        { title: 'Call the plumber', tabId: 'nextWeek' },
      ],
      SUNDAY,
    );
    await repos.completions.saveMany(
      ['2026-11-22', '2026-11-29'].map((day) =>
        createCompletion(
          { cardId: 'c0', date: d(day), outcome: 'skipped' },
          { clock: fixedClock(`${day}T09:00:00`), newId: sequentialIds(`r${day}`) },
        ),
      ),
    );
    await user.click(screen.getByRole('button', { name: 'Finish review' }));
    const done = await screen.findByRole('region', { name: 'Review done' });
    expect(within(done).getAllByText('Looks hard to start')).toHaveLength(1);
    expect(within(done).queryByRole('button', { name: 'Break up “Call the plumber”' })).toBeNull();
    await user.click(within(done).getByRole('button', { name: 'Break up “Do taxes”' }));
    expect(
      screen.getByRole('dialog', { name: 'This task looks hard to start.' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Yes, make it a series of tasks' }));
    expect(window.location.hash).toBe('#/card/c0/steps');
  });

  it('says when nothing got a skip', async () => {
    const { user } = await setup([{ tabId: 'thisMonth' }], SUNDAY);
    await user.click(screen.getByRole('button', { name: 'Finish review' }));
    expect(await screen.findByText('No card got a skip.')).toBeVisible();
  });

  it('says when the next review is, when there is nothing to review', async () => {
    await setup([{ tabId: 'nextWeek' }], '2026-12-08T10:00:00', '2026-12-06');
    expect(screen.getByText(/There’s nothing to review right now/)).toBeVisible();
    expect(screen.getByText(/Sunday, December 13/)).toBeVisible();
  });
});
