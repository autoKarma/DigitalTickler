import { describe, expect, it } from 'vitest';
import type { Card } from '../model/card';
import type { LocalDate } from '../model/localDate';
import { finishReview, isReviewDay, reviewSections, type ReviewSection } from './review';
import { rollover } from './rollover';
import { active, CATEGORIES, d, SETTINGS, testCtx } from './testkit';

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
