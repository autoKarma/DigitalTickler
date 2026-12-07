import { describe, expect, it } from 'vitest';
import { createCompletion, type CompletionRecord } from '../model/completion';
import type { RecurrenceRule } from '../model/recurrence';
import { tabLayout } from '../tabs/engine';
import { completeCard, fileCard, skipCard } from './actions';
import { fileNewCard, fileNewCardIn, filingPreview } from './fileNew';
import {
  backHome,
  bucketOrder,
  doneThisPeriod,
  homeTab,
  isUnscheduled,
  periodRecordsFrom,
  periodStart,
  pullToToday,
} from './frequency';
import { placeCard, advanceBucket } from './placement';
import { pullCard } from './pull';
import { quickFileChips } from './quickFile';
import { reviewSections } from './review';
import { rollover } from './rollover';
import { menuTabs, moveFromToday, todayCards } from './today';
import { active, BROAD, CATEGORIES, d, testCtx } from './testkit';
import { breakIntoSteps } from './hardToStart';

// Monday 7 December 2026.
const today = d('2026-12-07');
const ctx = () => testCtx('2026-12-07T12:00:00Z');

const mondays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [1],
  start: d('2026-11-30'),
  end: { type: 'never' },
};
const firstFriday: RecurrenceRule = {
  freq: 'monthly',
  interval: 1,
  monthly: { by: 'nthWeekday', nth: 1, weekday: 5 },
  start: d('2026-11-01'),
  end: { type: 'never' },
};

const weekly = (overrides = {}) =>
  active({ categoryId: 'recurring', tabId: 'weekly', filedOn: d('2026-12-01'), ...overrides });
const monthly = (overrides = {}) => weekly({ tabId: 'monthly', ...overrides });

const done = (cardId: string, date: string): CompletionRecord =>
  createCompletion({ cardId, date: d(date), outcome: 'completed' }, testCtx());

describe('homeTab (D-173)', () => {
  it('is the Weekly or Monthly tab the card was filed in', () => {
    expect(homeTab(weekly())).toBe('weekly');
    expect(homeTab(monthly({ recurrence: mondays }))).toBe('monthly');
  });

  it('else suits the schedule', () => {
    const rule = (r: Partial<RecurrenceRule>) =>
      homeTab(active({ categoryId: 'recurring', recurrence: { ...mondays, ...r } }));
    expect(rule({})).toBe('weekly');
    expect(rule({ interval: 2 })).toBe('monthly');
    expect(rule({ freq: 'daily', interval: 3 })).toBe('weekly');
    expect(rule({ freq: 'daily', interval: 10 })).toBe('monthly');
    expect(rule({ freq: 'yearly' })).toBe('monthly');
  });

  it('is null for a card with neither', () => {
    expect(homeTab(active({ categoryId: 'oneTime', tabId: 'someday' }))).toBeNull();
  });

  it('knows a card with no schedule', () => {
    expect(isUnscheduled(weekly())).toBe(true);
    expect(isUnscheduled(weekly({ recurrence: mondays }))).toBe(false);
    expect(isUnscheduled(active({ categoryId: 'recurring', tabId: 'someday' }))).toBe(false);
  });
});

describe('filing a Weekly or Monthly card (D-173)', () => {
  it('files a card with no schedule behind its tab, with no date', () => {
    const draft = { ...weekly(), status: 'draft' as const, filedOn: null };
    const result = fileNewCard(draft, 'recurring', today, BROAD, ctx());
    expect(result.ok && result.card).toMatchObject({
      status: 'active',
      tabId: 'weekly',
      dueDate: null,
      filedOn: '2026-12-07',
    });
  });

  it('files a card with a schedule behind its tab, on its next day', () => {
    const draft = { ...monthly({ recurrence: mondays }), status: 'draft' as const };
    const result = fileNewCard(draft, 'recurring', d('2026-12-08'), BROAD, ctx());
    expect(result.ok && result.card).toMatchObject({ tabId: 'monthly', dueDate: '2026-12-14' });
  });

  it('dropping on Weekly or Monthly keeps the tab', () => {
    const draft = { ...active({ categoryId: 'recurring' }), status: 'draft' as const };
    const result = fileNewCardIn(draft, 'recurring', 'monthly', today, BROAD, ctx());
    expect(result.ok && result.card).toMatchObject({ tabId: 'monthly', dueDate: null });
    expect(filingPreview(weekly(), 'recurring', today, BROAD)).toBe('weekly');
  });

  it('a repeating card behind no frequency tab still needs a schedule', () => {
    const draft = { ...active({ categoryId: 'recurring' }), status: 'draft' as const };
    const result = fileNewCard(draft, 'recurring', today, BROAD, ctx());
    expect(result.ok).toBe(false);
  });

  it('Daily means today', () => {
    const card = active({ categoryId: 'oneTime', status: 'draft' });
    expect(fileCard(card, { tabId: 'daily' }, today, BROAD, ctx())).toMatchObject({
      dueDate: '2026-12-07',
      tabId: null,
    });
  });

  it('moving a scheduled card between Weekly and Monthly keeps its day', () => {
    const card = weekly({ recurrence: mondays, dueDate: d('2026-12-14') });
    expect(fileCard(card, { tabId: 'monthly' }, today, BROAD, ctx())).toMatchObject({
      tabId: 'monthly',
      dueDate: '2026-12-14',
    });
    const undated = weekly({ recurrence: mondays });
    expect(fileCard(undated, { tabId: 'monthly' }, d('2026-12-08'), BROAD, ctx())).toMatchObject({
      dueDate: '2026-12-14',
    });
  });
});

describe('where Weekly and Monthly cards are (D-173)', () => {
  const layout = tabLayout(today, BROAD);
  const place = (card = weekly()) => placeCard(card, 'recurring', today, layout);

  it('a card with no schedule waits behind its tab', () => {
    expect(place()).toBe('weekly');
    expect(place(monthly())).toBe('monthly');
  });

  it('pulled to today, it is on Daily', () => {
    expect(place(pullToToday(weekly(), today, ctx()))).toBe('daily');
  });

  it('a scheduled card waits behind its tab until its day, however far off', () => {
    expect(place(monthly({ recurrence: firstFriday, dueDate: d('2026-12-11') }))).toBe('monthly');
    expect(place(weekly({ recurrence: mondays, dueDate: d('2026-12-14') }))).toBe('weekly');
    expect(
      place(active({ categoryId: 'recurring', recurrence: mondays, dueDate: d('2026-12-21') })),
    ).toBe('weekly');
  });

  it('on its day it comes to Today by itself', () => {
    expect(place(weekly({ recurrence: mondays, dueDate: today }))).toBe('daily');
  });

  it('a dated one-time card goes by its date', () => {
    const card = active({ categoryId: 'oneTime', dueDate: d('2026-12-20') });
    expect(placeCard(card, 'oneTime', today, layout)).toBe('monthly');
  });

  it('nothing moves on its own', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'monthly', filedOn: d('2026-01-01') });
    expect(advanceBucket(card, d('2027-06-01'), 'broad')).toBe(card);
  });

  it('Today shows daily cards, pulled cards and cards on their day only', () => {
    const cards = [
      active({ categoryId: 'daily' }),
      weekly(),
      pullToToday(monthly(), today, ctx()),
      weekly({ recurrence: mondays, dueDate: today }),
      weekly({ recurrence: mondays, dueDate: d('2026-12-14') }),
    ];
    const shown = todayCards({
      cards,
      categories: CATEGORIES,
      records: [],
      today,
      settings: BROAD,
    });
    expect(shown.map((c) => c.id)).toEqual([cards[0], cards[2], cards[3]].map((c) => c?.id));
  });
});

describe('pulling, doing and putting back (D-173)', () => {
  it('pulls a card with no schedule to today, keeping its home', () => {
    expect(pullToToday(weekly(), today, ctx())).toMatchObject({ tabId: 'weekly', dueDate: today });
  });

  it('only pulls cards with no schedule this way', () => {
    expect(() => pullToToday(weekly({ recurrence: mondays }), today, ctx())).toThrow(RangeError);
  });

  it('a scheduled card is pulled to Daily like any pull (D-102)', () => {
    const card = weekly({ recurrence: mondays, dueDate: d('2026-12-14') });
    expect(pullCard(card, { tabId: 'daily' }, today, BROAD, ctx())).toMatchObject({
      dueDate: today,
      pulledFrom: '2026-12-14',
    });
  });

  it('done, it goes back behind its tab and counts as done today', () => {
    const pulled = pullToToday(weekly(), today, ctx());
    const result = completeCard(pulled, 'recurring', today, ctx());
    expect(result.card).toMatchObject({ tabId: 'weekly', dueDate: null, status: 'active' });
    expect(result.records).toMatchObject([
      { cardId: pulled.id, date: today, outcome: 'completed' },
    ]);
  });

  it('skipped, it goes back with a skip', () => {
    const pulled = pullToToday(monthly(), today, ctx());
    const result = skipCard(pulled, 'recurring', today, ctx());
    expect(result.card).toMatchObject({ tabId: 'monthly', dueDate: null });
    expect(result.records).toMatchObject([{ outcome: 'skipped' }]);
  });

  it('a scheduled card done on its day waits for its next day', () => {
    const card = weekly({ recurrence: mondays, dueDate: today });
    expect(completeCard(card, 'recurring', today, ctx()).card).toMatchObject({
      tabId: 'weekly',
      dueDate: '2026-12-14',
    });
  });

  it('a first-Friday card done on its day waits behind Monthly for the next first Friday', () => {
    const card = monthly({ recurrence: firstFriday, dueDate: d('2026-12-04') });
    const after = completeCard(card, 'recurring', d('2026-12-04'), ctx()).card;
    // Friday 1 January 2027 is the first Friday of the new year.
    expect(after).toMatchObject({ tabId: 'monthly', dueDate: '2027-01-01' });
    expect(placeCard(after, 'recurring', d('2026-12-05'), tabLayout(d('2026-12-05'), BROAD))).toBe(
      'monthly',
    );
  });

  it('a recurring card with no schedule and no home cannot be done', () => {
    const card = active({ categoryId: 'recurring', tabId: 'someday' });
    expect(() => completeCard(card, 'recurring', today, ctx())).toThrow(/no recurrence/);
  });

  it('backHome clears the date', () => {
    expect(backHome(pullToToday(weekly(), today, ctx()), ctx())).toMatchObject({ dueDate: null });
  });

  it('when the day ends undone, it goes back quietly', () => {
    const pulled = pullToToday(weekly(), d('2026-12-06'), ctx());
    const scheduled = weekly({ recurrence: mondays, dueDate: d('2026-11-30') });
    const result = rollover(
      {
        cards: [pulled, scheduled],
        categories: CATEGORIES,
        records: [],
        lastOpened: d('2026-12-06'),
        today,
        mode: 'broad',
      },
      ctx(),
    );
    expect(result.cards).toMatchObject([
      { id: pulled.id, tabId: 'weekly', dueDate: null },
      { id: scheduled.id, tabId: 'weekly', dueDate: '2026-12-07' },
    ]);
    expect(result.records).toEqual([]);
    expect(result.catchUp).toEqual([]);
  });
});

describe('dragging off Today onto Weekly or Monthly (D-173)', () => {
  it('a pulled card goes back with no skip, behind the tab it was dropped on', () => {
    const pulled = pullToToday(weekly(), today, ctx());
    const result = moveFromToday(pulled, 'recurring', { tabId: 'monthly' }, today, BROAD, ctx());
    expect(result.card).toMatchObject({ tabId: 'monthly', dueDate: null });
    expect(result.records).toEqual([]);
  });

  it('a pulled scheduled card goes back to its day with no skip', () => {
    const card = weekly({ recurrence: mondays, dueDate: d('2026-12-14') });
    const pulled = pullCard(card, { tabId: 'daily' }, today, BROAD, ctx());
    const result = moveFromToday(pulled, 'recurring', { tabId: 'weekly' }, today, BROAD, ctx());
    expect(result.card).toMatchObject({ tabId: 'weekly', dueDate: '2026-12-14', pulledFrom: null });
    expect(result.records).toEqual([]);
  });

  it('a card on its scheduled day is skipped and waits for its next day', () => {
    const card = weekly({ recurrence: mondays, dueDate: today });
    const result = moveFromToday(card, 'recurring', { tabId: 'weekly' }, today, BROAD, ctx());
    expect(result.card).toMatchObject({ tabId: 'weekly', dueDate: '2026-12-14' });
    expect(result.records).toMatchObject([{ outcome: 'skipped', date: today }]);
  });

  it('the folders: Weekly, Monthly and Someday; repeating cards get Weekly and Monthly only', () => {
    expect(menuTabs('oneTime', today, BROAD).map((t) => t.id)).toEqual([
      'weekly',
      'monthly',
      'someday',
    ]);
    expect(menuTabs('recurring', today, BROAD).map((t) => t.id)).toEqual(['weekly', 'monthly']);
  });
});

describe('done this week or month (D-173)', () => {
  // Sunday-start weeks: the week of Monday Dec 7 starts Sunday Dec 6.
  it('a Weekly card counts as done from the start of the week', () => {
    const card = weekly();
    expect(doneThisPeriod(card, [done(card.id, '2026-12-06')], today, 0)).toBe(true);
    expect(doneThisPeriod(card, [done(card.id, '2026-12-05')], today, 0)).toBe(false);
  });

  it('follows the week start', () => {
    const card = weekly();
    expect(doneThisPeriod(card, [done(card.id, '2026-12-06')], today, 1)).toBe(false);
    expect(doneThisPeriod(card, [done(card.id, '2026-12-07')], today, 1)).toBe(true);
  });

  it('a Monthly card counts as done from the 1st', () => {
    const card = monthly();
    expect(doneThisPeriod(card, [done(card.id, '2026-12-01')], today, 0)).toBe(true);
    expect(doneThisPeriod(card, [done(card.id, '2026-11-30')], today, 0)).toBe(false);
  });

  it('resets at the year end', () => {
    const card = monthly();
    expect(doneThisPeriod(card, [done(card.id, '2026-12-31')], d('2027-01-01'), 0)).toBe(false);
  });

  it('a week across a month end still counts the days in the old month', () => {
    const card = weekly();
    // Week of Friday Jan 1 2027 starts Sunday Dec 27.
    expect(doneThisPeriod(card, [done(card.id, '2026-12-28')], d('2027-01-01'), 0)).toBe(true);
  });

  it('skips, other cards and later days do not count', () => {
    const card = weekly();
    const skip = createCompletion({ cardId: card.id, date: today, outcome: 'skipped' }, testCtx());
    expect(doneThisPeriod(card, [skip], today, 0)).toBe(false);
    expect(doneThisPeriod(card, [done('other', '2026-12-07')], today, 0)).toBe(false);
    expect(doneThisPeriod(card, [done(card.id, '2026-12-08')], today, 0)).toBe(false);
    const oneTime = active({ categoryId: 'oneTime', tabId: 'someday' });
    expect(doneThisPeriod(oneTime, [done(oneTime.id, '2026-12-07')], today, 0)).toBe(false);
  });

  it('periods start on the week start and the 1st', () => {
    expect(periodStart('weekly', today, 0)).toBe('2026-12-06');
    expect(periodStart('weekly', today, 1)).toBe('2026-12-07');
    expect(periodStart('monthly', today, 0)).toBe('2026-12-01');
  });

  it('the records needed date from the earlier of the two', () => {
    expect(periodRecordsFrom(today, 0)).toBe('2026-12-01');
    expect(periodRecordsFrom(d('2027-01-01'), 0)).toBe('2026-12-27');
    expect(periodRecordsFrom(d('2027-03-01'), 1)).toBe('2027-03-01');
  });

  it('done cards go to the bottom of the tab, each keeping its order', () => {
    const [a, b, c, e] = [weekly(), weekly(), weekly(), weekly()];
    const records = [done(a.id, '2026-12-07'), done(c.id, '2026-12-06')];
    expect(bucketOrder([a, b, c, e], records, today, 0).map((x) => x.id)).toEqual(
      [b, e, a, c].map((x) => x.id),
    );
  });
});

describe('chips, steps and the review (D-173)', () => {
  it('offers Today, Daily, Weekly and Monthly, each setting the type', () => {
    expect(quickFileChips(today, BROAD)).toEqual([
      { label: 'Today', tabId: 'daily', kind: 'oneTime' },
      { label: 'Daily', tabId: 'daily', kind: 'daily' },
      { label: 'Weekly', tabId: 'weekly', kind: 'recurring' },
      { label: 'Monthly', tabId: 'monthly', kind: 'recurring' },
    ]);
  });

  it('puts the steps of a card that is hard to start behind Weekly', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'monthly' });
    const result = breakIntoSteps(card, 'oneTime', ['Find forms'], today, BROAD, ctx());
    expect(result.steps.map((s) => [s.tabId, s.dueDate])).toEqual([['weekly', null]]);
  });

  it('the review shows Weekly, with no skips', () => {
    const cards = [weekly(), monthly(), active({ categoryId: 'oneTime', tabId: 'someday' })];
    const sections = reviewSections(cards, CATEGORIES, d('2026-12-06'), BROAD);
    expect(sections.map((s) => [s.tabId, s.cards.length, s.skipIfKept])).toEqual([
      ['weekly', 1, false],
    ]);
  });

  it("and Monthly too at the month's last review", () => {
    const cards = [weekly(), monthly()];
    const sections = reviewSections(cards, CATEGORIES, d('2026-12-27'), BROAD);
    expect(sections.map((s) => [s.tabId, s.skipIfKept])).toEqual([
      ['weekly', false],
      ['monthly', false],
    ]);
  });
});
