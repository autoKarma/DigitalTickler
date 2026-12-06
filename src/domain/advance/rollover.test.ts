import { describe, expect, it } from 'vitest';
import type { Card } from '../model/card';
import { createCompletion, type CompletionRecord } from '../model/completion';
import type { LocalDate } from '../model/localDate';
import type { RecurrenceRule } from '../model/recurrence';
import { CATCH_UP_DAYS } from './catchUp';
import { rollover } from './rollover';
import { seasonEndingIn, seasonsEndedBetween } from './seasons';
import { active, CATEGORIES, d, testCtx } from './testkit';

function run(
  cards: Card[],
  lastOpened: LocalDate,
  today: LocalDate,
  records: CompletionRecord[] = [],
) {
  return rollover({ cards, categories: CATEGORIES, records, lastOpened, today }, testCtx());
}

const done = (cardId: string, date: string, outcome: 'completed' | 'skipped' = 'completed') =>
  createCompletion({ cardId, date: d(date), outcome }, testCtx());

describe('seasons', () => {
  it('knows each season occurrence, with winter spanning the year end', () => {
    expect(seasonEndingIn('winter', 2028)).toEqual({
      season: 'winter',
      start: '2027-12-01',
      end: '2028-02-29',
    });
    expect(seasonEndingIn('fall', 2027).end).toBe('2027-11-30');
  });

  it('lists seasons that ended in the elapsed days', () => {
    expect(seasonsEndedBetween(d('2027-05-30'), d('2027-06-02')).map((s) => s.season)).toEqual([
      'spring',
    ]);
    expect(seasonsEndedBetween(d('2027-05-31'), d('2027-06-01')).map((s) => s.season)).toEqual([
      'spring',
    ]);
    expect(seasonsEndedBetween(d('2027-06-01'), d('2027-06-02'))).toEqual([]);
    expect(seasonsEndedBetween(d('2027-01-10'), d('2028-01-10')).map((s) => s.season)).toEqual([
      'winter',
      'spring',
      'summer',
      'fall',
    ]);
  });
});

describe('rollover: catch-up (WL 8.8)', () => {
  it('offers unanswered days of a daily card within the last 7 days, oldest first', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-11-01') });
    const result = run([card], d('2026-12-04'), d('2026-12-07'), [done(card.id, '2026-12-03')]);
    expect(CATCH_UP_DAYS).toBe(7);
    expect(result.catchUp.map((c) => c.date)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(result.records).toEqual([]);
  });

  it('never offers days before the card was filed', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-05') });
    expect(run([card], d('2026-12-05'), d('2026-12-07')).catchUp.map((c) => c.date)).toEqual([
      '2026-12-05',
      '2026-12-06',
    ]);
  });

  it('offers missed recurring occurrences and moves the card to its next date', () => {
    const rule: RecurrenceRule = {
      freq: 'weekly',
      interval: 1,
      byWeekday: [1, 4],
      start: d('2026-11-02'),
      end: { type: 'never' },
    };
    const card = active({
      categoryId: 'recurring',
      recurrence: rule,
      dueDate: d('2026-12-03'),
      filedOn: d('2026-11-02'),
    });
    const result = run([card], d('2026-12-02'), d('2026-12-09'));
    expect(result.catchUp.map((c) => c.date)).toEqual(['2026-12-03', '2026-12-07']);
    expect(result.cards).toMatchObject([{ id: card.id, dueDate: '2026-12-10' }]);
  });

  it('marks a recurring card done when its schedule has ended', () => {
    const rule: RecurrenceRule = {
      freq: 'daily',
      interval: 1,
      start: d('2026-11-01'),
      end: { type: 'until', date: d('2026-12-01') },
    };
    const card = active({
      categoryId: 'recurring',
      recurrence: rule,
      dueDate: d('2026-12-01'),
      filedOn: d('2026-11-01'),
    });
    expect(run([card], d('2026-12-01'), d('2026-12-03')).cards[0]?.status).toBe('done');
  });
});

describe('rollover: no skips from time passing (D-063)', () => {
  it('a 3-week absence across a month end and a season end records nothing', () => {
    const cards = [
      active({ categoryId: 'daily', filedOn: d('2026-10-01') }),
      active({ categoryId: 'oneTime', dueDate: d('2026-11-20'), filedOn: d('2026-11-01') }),
      active({ categoryId: 'oneTime', tabId: 'nextWeek', filedOn: d('2026-11-10') }),
      active({ categoryId: 'oneTime', tabId: 'thisMonth', filedOn: d('2026-11-10') }),
      active({ categoryId: 'oneTime', tabId: 'fall', filedOn: d('2026-08-10') }), // never reviewed
    ];
    const result = run(cards, d('2026-11-18'), d('2026-12-09'));
    expect(result.records).toEqual([]);
    // Only the last 7 days are offered for the daily card; older days stay blank.
    expect(result.catchUp.map((c) => c.date)).toEqual([
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
      '2026-12-07',
      '2026-12-08',
    ]);
    // Overdue one-time and undated cards are not changed.
    expect(result.cards).toEqual([]);
  });

  it('nothing happens when it is still the same day', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'nextMonth', filedOn: d('2026-12-02') });
    expect(run([card], d('2026-12-02'), d('2026-12-02'))).toEqual({
      cards: [],
      records: [],
      catchUp: [],
    });
  });
});

describe('rollover: seasons (D-062)', () => {
  const spring = (reviewKeptOn: string | null) =>
    active({
      categoryId: 'oneTime',
      tabId: 'spring',
      filedOn: d('2027-01-10'),
      reviewKeptOn: reviewKeptOn === null ? null : d(reviewKeptOn),
    });

  it('a season card left in a review during the season gets one skip when the season ends', () => {
    const card = spring('2027-02-28'); // the review just before spring
    const result = run([card], d('2027-05-30'), d('2027-06-02'));
    expect(result.records).toMatchObject([
      { cardId: card.id, date: '2027-05-31', outcome: 'skipped' },
    ]);
    // It stays in the season tab.
    expect(result.cards).toEqual([]);
  });

  it('counts the skip once, even across several rollovers', () => {
    const card = spring('2027-04-25');
    expect(run([card], d('2027-05-30'), d('2027-05-31')).records).toEqual([]);
    expect(run([card], d('2027-05-31'), d('2027-06-01')).records).toHaveLength(1);
    expect(run([card], d('2027-06-01'), d('2027-06-05')).records).toEqual([]);
  });

  it('no skip if the user never saw it in a review during that season', () => {
    expect(run([spring(null)], d('2027-02-01'), d('2027-06-10')).records).toEqual([]);
    expect(run([spring('2026-05-01')], d('2027-02-01'), d('2027-06-10')).records).toEqual([]);
  });

  it('no skip for a season that ends while the card is in a different season', () => {
    const card = { ...spring('2027-02-28'), tabId: 'summer' };
    expect(run([card], d('2027-05-30'), d('2027-06-02')).records).toEqual([]);
  });

  it('winter ending on a leap day', () => {
    const card = active({
      categoryId: 'oneTime',
      tabId: 'winter',
      filedOn: d('2027-11-01'),
      reviewKeptOn: d('2027-11-28'),
    });
    expect(run([card], d('2028-02-28'), d('2028-03-01')).records).toMatchObject([
      { date: '2028-02-29' },
    ]);
  });
});

describe('rollover: buckets', () => {
  it('moves Next month cards into This month when the month turns', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'nextMonth', filedOn: d('2026-12-02') });
    expect(run([card], d('2026-12-31'), d('2027-01-01')).cards).toMatchObject([
      { id: card.id, tabId: 'thisMonth', filedOn: '2027-01-01' },
    ]);
  });

  it('in Classic, brings month-tab cards to today when their month starts (D-172)', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'jan', filedOn: d('2026-12-02') });
    const result = rollover(
      {
        cards: [card],
        categories: CATEGORIES,
        records: [],
        lastOpened: d('2026-12-31'),
        today: d('2027-01-01'),
        mode: 'classic',
      },
      testCtx(),
    );
    expect(result.cards).toMatchObject([{ id: card.id, tabId: 'jan', needsReschedule: true }]);
  });

  it('ignores cards that are not active, and uncategorized ones', () => {
    const cards = [
      active({
        categoryId: 'oneTime',
        status: 'done',
        doneAt: 'x',
        tabId: 'nextMonth',
        filedOn: d('2026-12-02'),
      }),
      active({ categoryId: 'mystery', tabId: 'nextWeek', filedOn: d('2026-12-02') }),
    ];
    expect(run(cards, d('2026-12-31'), d('2027-01-02'))).toEqual({
      cards: [],
      records: [],
      catchUp: [],
    });
  });
});
