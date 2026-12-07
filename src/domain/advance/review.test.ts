import { describe, expect, it } from 'vitest';
import type { Card } from '../model/card';
import type { LocalDate } from '../model/localDate';
import {
  currentReviewDate,
  finishReview,
  isReviewDay,
  pendingReview,
  reviewSections,
  skipsIfKept,
  type ReviewSection,
} from './review';
import { rollover } from './rollover';
import { active, CATEGORIES, CLASSIC, d, SETTINGS, testCtx } from './testkit';

const sectionsFor = (cards: Card[], date: LocalDate) =>
  reviewSections(cards, CATEGORIES, date, SETTINGS);
const summary = (sections: ReviewSection[]) =>
  sections.map((s) => ({ tab: s.tabId, n: s.cards.length, skip: s.skipIfKept }));

describe('isReviewDay', () => {
  it('matches the configured weekday', () => {
    expect(isReviewDay(d('2026-12-06'), { reviewDay: 0 })).toBe(true);
    expect(isReviewDay(d('2026-12-07'), { reviewDay: 0 })).toBe(false);
    expect(isReviewDay(d('2026-12-07'), { reviewDay: 1 })).toBe(true);
  });
});

describe('reviewSections (WL 8.9)', () => {
  const cards = [
    active({ categoryId: 'oneTime', tabId: 'nextWeek' }),
    active({ categoryId: 'idea', tabId: 'thisMonth' }),
    active({ categoryId: 'project', tabId: 'nextMonth' }),
    active({ categoryId: 'oneTime', tabId: 'winter' }),
    active({ categoryId: 'oneTime', tabId: 'spring' }),
    active({ categoryId: 'oneTime', tabId: 'someday' }),
    active({ categoryId: 'daily' }),
  ];

  it('a mid-month review shows Next week and This month; only Next week skips', () => {
    expect(summary(sectionsFor(cards, d('2026-12-06')))).toEqual([
      { tab: 'nextWeek', n: 1, skip: true },
      { tab: 'thisMonth', n: 1, skip: false },
    ]);
  });

  it("the month's last review also shows Next month and the coming month's season, and This month skips", () => {
    expect(summary(sectionsFor(cards, d('2026-12-27')))).toEqual([
      { tab: 'nextWeek', n: 1, skip: true },
      { tab: 'thisMonth', n: 1, skip: true },
      { tab: 'nextMonth', n: 1, skip: false },
      { tab: 'winter', n: 1, skip: false },
    ]);
  });

  it('a season is shown at the last review before it starts, even when it starts on a review day', () => {
    // Spring 2026 starts on Sunday 2026-03-01.
    expect(sectionsFor(cards, d('2026-02-22')).map((s) => s.tabId)).toContain('spring');
    expect(sectionsFor(cards, d('2026-03-01')).map((s) => s.tabId)).not.toContain('spring');
    // ...and again before each month of the season.
    expect(sectionsFor(cards, d('2026-03-29')).map((s) => s.tabId)).toContain('spring');
    expect(sectionsFor(cards, d('2026-04-26')).map((s) => s.tabId)).toContain('spring');
    expect(sectionsFor(cards, d('2026-05-31')).map((s) => s.tabId)).not.toContain('spring');
  });

  it('includes dated cards by where they are today', () => {
    const dated = active({ categoryId: 'recurring', dueDate: d('2026-12-14') });
    expect(summary(sectionsFor([dated], d('2026-12-06')))).toEqual([
      { tab: 'nextWeek', n: 1, skip: true },
    ]);
  });

  it('skips cards with an unknown category', () => {
    expect(
      sectionsFor([active({ categoryId: 'mystery', tabId: 'nextWeek' })], d('2026-12-06')),
    ).toEqual([]);
  });
});

describe('reviewSections in Classic (D-172)', () => {
  const sections = (cards: Card[], date: string, placedOn = date) =>
    summary(reviewSections(cards, CATEGORIES, d(date), CLASSIC, d(placedOn)));

  it('shows the day tabs 7–13 days after the review day', () => {
    // Sunday Dec 6 2026: Dec 13 … Dec 19.
    const cards = [
      active({ categoryId: 'oneTime', dueDate: d('2026-12-12') }),
      active({ categoryId: 'oneTime', dueDate: d('2026-12-13') }),
      active({ categoryId: 'recurring', dueDate: d('2026-12-19') }),
      active({ categoryId: 'oneTime', dueDate: d('2026-12-20') }),
      active({ categoryId: 'oneTime', tabId: 'jan', filedOn: d('2026-12-01') }),
    ];
    expect(sections(cards, '2026-12-06')).toEqual([
      { tab: 'd13', n: 1, skip: true },
      { tab: 'd19', n: 1, skip: true },
    ]);
  });

  it("adds next month's tab when it starts within the coming week", () => {
    const cards = [
      active({ categoryId: 'oneTime', dueDate: d('2027-01-05') }),
      active({ categoryId: 'idea', tabId: 'jan', filedOn: d('2026-12-01') }),
      active({ categoryId: 'oneTime', tabId: 'feb', filedOn: d('2026-12-01') }),
    ];
    expect(sections(cards, '2026-12-27')).toEqual([
      { tab: 'd5', n: 1, skip: true },
      { tab: 'jan', n: 1, skip: false },
    ]);
  });

  it('opened later in the week, keeps the same days', () => {
    const card = active({ categoryId: 'oneTime', dueDate: d('2026-12-19') });
    expect(sections([card], '2026-12-06', '2026-12-09')).toEqual([
      { tab: 'd19', n: 1, skip: true },
    ]);
  });
});

describe('reviewSections opened after the review day (9.1, D-167)', () => {
  it('keeps the review day’s sections and skip rules, but places cards as they are now', () => {
    // Review of Sunday Nov 29 (the month's last), opened on Tuesday Dec 1.
    // Dec 20 was behind Next month on Nov 29; on Dec 1 it is behind This month.
    const dated = active({ categoryId: 'oneTime', dueDate: d('2026-12-20') });
    const sections = reviewSections(
      [dated],
      CATEGORIES,
      d('2026-11-29'),
      SETTINGS,
      d('2026-12-01'),
    );
    expect(summary(sections)).toEqual([{ tab: 'thisMonth', n: 1, skip: true }]);
    expect(summary(sectionsFor([dated], d('2026-11-29')))).toEqual([
      { tab: 'nextMonth', n: 1, skip: false },
    ]);
    expect(
      summary(
        reviewSections(
          [active({ categoryId: 'oneTime', tabId: 'thisMonth' })],
          CATEGORIES,
          d('2026-11-29'),
          SETTINGS,
          d('2026-12-01'),
        ),
      ),
    ).toEqual([{ tab: 'thisMonth', n: 1, skip: true }]);
  });
});

describe('currentReviewDate', () => {
  it('is today on the review day, else the latest review day before it', () => {
    expect(currentReviewDate(d('2026-12-06'), { reviewDay: 0 })).toBe('2026-12-06');
    expect(currentReviewDate(d('2026-12-07'), { reviewDay: 0 })).toBe('2026-12-06');
    expect(currentReviewDate(d('2026-12-12'), { reviewDay: 0 })).toBe('2026-12-06');
    expect(currentReviewDate(d('2026-12-13'), { reviewDay: 0 })).toBe('2026-12-13');
  });

  it('crosses month and year boundaries, for any review day', () => {
    // Fri 2027-01-01, review day Wednesday → Wed 2026-12-30.
    expect(currentReviewDate(d('2027-01-01'), { reviewDay: 3 })).toBe('2026-12-30');
    // Sat 2028-03-04, review day Monday → Mon 2028-02-28 (a leap year).
    expect(currentReviewDate(d('2028-03-04'), { reviewDay: 1 })).toBe('2028-02-28');
  });
});

describe('pendingReview (9.1, D-167)', () => {
  const settings = { ...SETTINGS, reviewDay: 0 as const };
  const nextWeek = active({ categoryId: 'oneTime', tabId: 'nextWeek' });
  const month = active({ categoryId: 'idea', tabId: 'thisMonth' });
  const offer = (today: string, reviewDoneOn: string | null, cards: Card[] = [nextWeek, month]) =>
    pendingReview({
      cards,
      categories: CATEGORIES,
      today: d(today),
      settings,
      reviewDoneOn: reviewDoneOn === null ? null : d(reviewDoneOn),
    });

  it('offers the current review on the review day, with its sections and card count', () => {
    const review = offer('2026-12-06', null);
    expect(review?.reviewDate).toBe('2026-12-06');
    expect(review?.cardCount).toBe(2);
    expect(review?.sections.map((s) => s.tabId)).toEqual(['nextWeek', 'thisMonth']);
  });

  it('stays on offer until the next review day (WL 8.9: missed days)', () => {
    expect(offer('2026-12-09', null)?.reviewDate).toBe('2026-12-06');
    expect(offer('2026-12-12', '2026-11-29')?.reviewDate).toBe('2026-12-06');
  });

  it('is not offered once this review is done; the next review day offers the next one', () => {
    expect(offer('2026-12-06', '2026-12-06')).toBeNull();
    expect(offer('2026-12-12', '2026-12-06')).toBeNull();
    expect(offer('2026-12-13', '2026-12-06')?.reviewDate).toBe('2026-12-13');
  });

  it('only the current review is offered: older missed reviews are not made up (D-063)', () => {
    expect(offer('2026-12-20', '2026-11-29')?.reviewDate).toBe('2026-12-20');
  });

  it('is not offered when there is nothing to review', () => {
    expect(offer('2026-12-06', null, [])).toBeNull();
    expect(
      offer('2026-12-06', null, [active({ categoryId: 'oneTime', tabId: 'someday' })]),
    ).toBeNull();
  });

  it('follows the review day setting', () => {
    const monday = pendingReview({
      cards: [nextWeek],
      categories: CATEGORIES,
      today: d('2026-12-09'),
      settings: { ...SETTINGS, reviewDay: 1 },
      reviewDoneOn: d('2026-12-06'),
    });
    expect(monday?.reviewDate).toBe('2026-12-07');
  });
});

describe('skipsIfKept (9.2)', () => {
  const review = d('2026-12-06');
  const section = (skipIfKept: boolean): ReviewSection => ({
    tabId: 'nextWeek',
    cards: [],
    skipIfKept,
  });

  it('is true for an undated card left in a skipping section', () => {
    expect(
      skipsIfKept(active({ categoryId: 'oneTime', tabId: 'nextWeek' }), section(true), review),
    ).toBe(true);
  });

  it('is false in a section that does not skip, for dated cards, and for cards filed after the review day', () => {
    const undated = active({ categoryId: 'oneTime', tabId: 'nextWeek' });
    expect(skipsIfKept(undated, section(false), review)).toBe(false);
    expect(
      skipsIfKept(
        active({ categoryId: 'oneTime', dueDate: d('2026-12-15') }),
        section(true),
        review,
      ),
    ).toBe(false);
    expect(
      skipsIfKept(
        active({ categoryId: 'oneTime', tabId: 'nextWeek', filedOn: d('2026-12-07') }),
        section(true),
        review,
      ),
    ).toBe(false);
  });
});

describe('finishReview', () => {
  const review = d('2026-12-27'); // last review of December

  it('cards left in Next week, and in This month at the last review, get one skip each (D-062)', () => {
    const keepNext = active({ categoryId: 'oneTime', tabId: 'nextWeek' });
    const moved = active({ categoryId: 'oneTime', tabId: 'nextWeek' });
    const keepMonth = active({ categoryId: 'oneTime', tabId: 'thisMonth' });
    const keepSeason = active({ categoryId: 'oneTime', tabId: 'winter' });
    const sections = sectionsFor([keepNext, moved, keepMonth, keepSeason], review);
    const { cards, records } = finishReview(sections, new Set([moved.id]), review, testCtx());
    expect(records.map((r) => [r.cardId, r.date, r.outcome])).toEqual([
      [keepNext.id, '2026-12-27', 'skipped'],
      [keepMonth.id, '2026-12-27', 'skipped'],
    ]);
    expect(cards.map((c) => [c.id, c.reviewKeptOn])).toEqual([
      [keepNext.id, '2026-12-27'],
      [keepMonth.id, '2026-12-27'],
      [keepSeason.id, '2026-12-27'],
    ]);
  });

  it('This month cards are not skipped at earlier reviews of the month', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'thisMonth' });
    const sections = sectionsFor([card], d('2026-12-06'));
    expect(finishReview(sections, new Set(), d('2026-12-06'), testCtx()).records).toEqual([]);
  });

  it('dated cards left in place are not skipped: they move on by date', () => {
    const card = active({ categoryId: 'oneTime', dueDate: d('2026-12-14') });
    const sections = sectionsFor([card], d('2026-12-06'));
    expect(finishReview(sections, new Set(), d('2026-12-06'), testCtx()).records).toEqual([]);
  });

  it('cards filed after the review day are kept without a skip (D-167)', () => {
    // Filed in Next week on the Monday after; the review is finished on Tuesday.
    const late = active({ categoryId: 'oneTime', tabId: 'nextWeek', filedOn: d('2026-12-28') });
    const early = active({ categoryId: 'oneTime', tabId: 'nextWeek', filedOn: d('2026-12-27') });
    const sections = reviewSections([late, early], CATEGORIES, review, SETTINGS, d('2026-12-29'));
    const { cards, records } = finishReview(sections, new Set(), review, testCtx());
    expect(records.map((r) => r.cardId)).toEqual([early.id]);
    expect(cards.map((c) => c.id)).toEqual([late.id, early.id]);
  });

  it('gives a card at most one skip per review', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'nextWeek' });
    const twice: ReviewSection[] = [
      { tabId: 'nextWeek', cards: [card], skipIfKept: true },
      { tabId: 'thisMonth', cards: [card], skipIfKept: true },
    ];
    expect(finishReview(twice, new Set(), review, testCtx()).records).toHaveLength(1);
  });
});

describe('season flow end to end', () => {
  it('reviewed and kept before spring → one skip when spring ends; never reviewed → none', () => {
    const kept = active({ categoryId: 'oneTime', tabId: 'spring', filedOn: d('2027-01-10') });
    const ignored = active({ categoryId: 'oneTime', tabId: 'spring', filedOn: d('2027-01-10') });

    // Sunday 2027-02-28: March starts in the coming week, so spring is shown.
    // The user only finishes a review that includes `kept`.
    const review = d('2027-02-28');
    const sections = reviewSections([kept], CATEGORIES, review, SETTINGS);
    expect(sections.map((s) => s.tabId)).toEqual(['spring']);
    const reviewed = finishReview(sections, new Set(), review, testCtx()).cards;
    expect(reviewed.map((c) => c.reviewKeptOn)).toEqual(['2027-02-28']);

    const result = rollover(
      {
        cards: [...reviewed, ignored],
        categories: CATEGORIES,
        records: [],
        lastOpened: d('2027-05-30'),
        today: d('2027-06-02'),
      },
      testCtx(),
    );
    expect(result.records.map((r) => [r.cardId, r.date])).toEqual([[kept.id, '2027-05-31']]);
  });
});
