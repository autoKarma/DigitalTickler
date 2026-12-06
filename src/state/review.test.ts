import { describe, expect, it } from 'vitest';
import { fixedClock } from '@domain/clock';
import { createCard, localDate as d, sequentialIds, type CardInput } from '@domain/model';
import type { Repositories } from '@data/repositories';
import { testCtx } from '../test/db';
import { testRepos } from '../test/store';
import { createAppStore } from './appStore';
import { currentReview, showsReviewBanner } from './selectors';

async function open(repos: Repositories, now: string) {
  const store = createAppStore({
    clock: fixedClock(now),
    newId: sequentialIds('z'),
    connect: () => Promise.resolve(repos),
  });
  await store.getState().load();
  return store;
}

async function box(cards: Partial<CardInput>[], lastOpened: string | null) {
  const repos = await testRepos();
  await repos.settings.save({ ...(await repos.settings.get()), firstRunDone: true });
  await repos.cards.saveMany(
    cards.map((input, i) => ({
      ...createCard(
        { categoryId: 'oneTime', title: `Card ${String(i)}`, status: 'active', ...input },
        testCtx(),
      ),
      id: `c${String(i)}`,
    })),
  );
  if (lastOpened !== null) await repos.meta.setLastOpened(d(lastOpened));
  return repos;
}

type Store = Awaited<ReturnType<typeof open>>;
const review = (store: Store) => currentReview(store.getState());
const banner = (store: Store) => showsReviewBanner(review(store), store.getState());

const NEXT_WEEK = { tabId: 'nextWeek' as const, filedOn: d('2026-11-30') };

describe('the weekly review in the store (part 9.1, D-167)', () => {
  it('offers the review on the review day (Sunday by default)', async () => {
    const store = await open(await box([NEXT_WEEK], '2026-12-05'), '2026-12-06T09:00:00');
    expect(review(store)?.reviewDate).toBe('2026-12-06');
    expect(review(store)?.cardCount).toBe(1);
    expect(banner(store)).toBe(true);
  });

  it('keeps offering a missed review until the next review day', async () => {
    const store = await open(await box([NEXT_WEEK], '2026-12-02'), '2026-12-09T09:00:00');
    expect(review(store)?.reviewDate).toBe('2026-12-06');
  });

  it('the very first open marks the current review as done, so none is offered from before', async () => {
    const repos = await box([NEXT_WEEK], null);
    const store = await open(repos, '2026-12-08T09:00:00');
    expect(review(store)).toBeNull();
    expect(await repos.meta.reviewDoneOn()).toBe('2026-12-06');
    // The next review day offers the next review.
    expect(review(await open(repos, '2026-12-13T09:00:00'))?.reviewDate).toBe('2026-12-13');
  });

  it('a finished review is not offered again', async () => {
    const repos = await box([NEXT_WEEK], '2026-12-05');
    await repos.meta.setReviewDoneOn(d('2026-12-06'));
    expect(review(await open(repos, '2026-12-06T09:00:00'))).toBeNull();
  });

  it('"Not now" hides the banner until tomorrow, the review stays on offer, and Undo brings it back', async () => {
    const repos = await box([NEXT_WEEK], '2026-12-05');
    const store = await open(repos, '2026-12-06T09:00:00');
    const previous = await store.getState().snoozeReview();
    expect(previous).toBeNull();
    expect(banner(store)).toBe(false);
    expect(review(store)).not.toBeNull();
    expect(await repos.meta.reviewSnoozedOn()).toBe('2026-12-06');

    await store.getState().undoSnoozeReview(previous);
    expect(banner(store)).toBe(true);
    expect(await repos.meta.reviewSnoozedOn()).toBeNull();

    await store.getState().snoozeReview();
    expect(banner(await open(repos, '2026-12-06T18:00:00'))).toBe(false);
    expect(banner(await open(repos, '2026-12-07T09:00:00'))).toBe(true);
  });

  it('follows a change of review day in Settings', async () => {
    const store = await open(await box([NEXT_WEEK], '2026-12-06'), '2026-12-07T09:00:00');
    await store.getState().updateSettings({ reviewDay: 1 });
    expect(review(store)?.reviewDate).toBe('2026-12-07');
  });
});

describe('moving cards and finishing the review (part 9.2, D-169)', () => {
  const card = (tabId: 'nextWeek' | 'thisMonth') => ({ tabId, filedOn: d('2026-11-30') });

  it('a moved card is filed at once and remembered; Undo takes it back', async () => {
    const repos = await box([card('nextWeek'), card('nextWeek')], '2026-12-05');
    const store = await open(repos, '2026-12-06T09:00:00');
    const change = await store.getState().moveInReview('c0', { tabId: 'someday' });
    expect(change?.after.tabId).toBe('someday');
    expect((await repos.cards.get('c0'))?.tabId).toBe('someday');
    expect(await repos.meta.reviewMoves()).toEqual({ reviewDate: '2026-12-06', cardIds: ['c0'] });
    expect(review(store)?.cardCount).toBe(1);

    if (!change) throw new Error('not moved');
    await store.getState().undoMoveInReview(change);
    expect((await repos.cards.get('c0'))?.tabId).toBe('nextWeek');
    expect(await repos.meta.reviewMoves()).toEqual({ reviewDate: '2026-12-06', cardIds: [] });
  });

  it('Finish skips the cards left in Next week, not the moved ones, and offers no review after', async () => {
    const repos = await box([card('nextWeek'), card('nextWeek'), card('thisMonth')], '2026-12-05');
    let store = await open(repos, '2026-12-06T09:00:00');
    // Moved from Next week to This month: shown again, but it gets no skip.
    await store.getState().moveInReview('c1', { tabId: 'thisMonth' });
    // The move is remembered across a reload.
    store = await open(repos, '2026-12-06T10:00:00');
    const summary = await store.getState().completeReview();
    expect(summary).toEqual({
      reviewDate: '2026-12-06',
      skipped: [expect.objectContaining({ id: 'c0' })],
      kept: 2,
      moved: 1,
      hardToStart: [],
    });
    const records = await repos.completions.onDate(d('2026-12-06'));
    expect(records.map((r) => [r.cardId, r.outcome])).toEqual([['c0', 'skipped']]);
    expect(store.getState().todayRecords.map((r) => r.cardId)).toEqual(['c0']);
    expect((await repos.cards.get('c2'))?.reviewKeptOn).toBe('2026-12-06');
    expect(await repos.meta.reviewDoneOn()).toBe('2026-12-06');
    expect(await repos.meta.reviewMoves()).toBeNull();
    expect(review(store)).toBeNull();
    expect(await store.getState().completeReview()).toBeNull();
  });

  it('moves from an earlier review are forgotten', async () => {
    const repos = await box([card('nextWeek')], '2026-12-12');
    await repos.meta.setReviewMoves({ reviewDate: d('2026-12-06'), cardIds: ['c0'] });
    const store = await open(repos, '2026-12-13T09:00:00');
    const summary = await store.getState().completeReview();
    expect(summary?.skipped.map((c) => c.id)).toEqual(['c0']);
    expect(summary?.moved).toBe(0);
  });
});
