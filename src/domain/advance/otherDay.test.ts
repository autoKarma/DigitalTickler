import { describe, expect, it } from 'vitest';
import { createCompletion, type CompletionOutcome } from '../model/completion';
import type { RecurrenceRule } from '../model/recurrence';
import { fixedClock } from '../clock';
import { sequentialIds } from '../model/ids';
import { canFinishAhead, DAY_PAGER_DAYS, futureDayCards, pagerOffset, pastDay } from './otherDay';
import { active, CATEGORIES, d } from './testkit';

const TODAY = d('2026-12-07'); // a Monday

/** Mondays and Thursdays. */
const monThu: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [1, 4],
  start: d('2026-11-02'),
  end: { type: 'never' },
};

const future = (
  cards: Parameters<typeof futureDayCards>[0]['cards'],
  date: string,
  today = TODAY,
) => futureDayCards({ cards, categories: CATEGORIES, date: d(date), today }).map((c) => c.id);

describe('pagerOffset', () => {
  it('keeps the day within a week of today', () => {
    expect(DAY_PAGER_DAYS).toBe(7);
    expect(pagerOffset(3)).toBe(3);
    expect(pagerOffset(-8)).toBe(-7);
    expect(pagerOffset(9)).toBe(7);
    expect(pagerOffset(0)).toBe(0);
  });
});

describe('futureDayCards (D-200)', () => {
  it('shows one-time, idea and project cards dated that day', () => {
    const call = active({ categoryId: 'oneTime', dueDate: d('2026-12-08') });
    const idea = active({ categoryId: 'idea', dueDate: d('2026-12-08') });
    const project = active({ categoryId: 'project', dueDate: d('2026-12-08') });
    const later = active({ categoryId: 'oneTime', dueDate: d('2026-12-09') });
    expect(future([later, call, idea, project], '2026-12-08')).toEqual([
      call.id,
      project.id,
      idea.id,
    ]);
    expect(future([later, call], '2026-12-09')).toEqual([later.id]);
  });

  it('leaves out daily cards, folders with no date, and cards on today’s table', () => {
    const daily = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const nextWeek = active({ categoryId: 'oneTime', tabId: 'nextWeek' });
    const overdue = active({ categoryId: 'oneTime', dueDate: d('2026-12-05') });
    const waiting = active({
      categoryId: 'oneTime',
      dueDate: d('2026-12-08'),
      needsReschedule: true,
    });
    expect(future([daily, nextWeek, overdue, waiting], '2026-12-08')).toEqual([]);
  });

  it('leaves out cards that are done, drafts and archived ones', () => {
    const done = active({ categoryId: 'oneTime', dueDate: d('2026-12-08'), status: 'done' });
    const draft = active({ categoryId: 'oneTime', dueDate: d('2026-12-08'), status: 'draft' });
    const archived = active({
      categoryId: 'oneTime',
      dueDate: d('2026-12-08'),
      status: 'archived',
    });
    expect(future([done, draft, archived], '2026-12-08')).toEqual([]);
  });

  it('shows a recurring card on its next date and on each later occurrence', () => {
    // Due today (Monday): back on Thursday and the Monday after.
    const card = active({ categoryId: 'recurring', recurrence: monThu, dueDate: TODAY });
    expect(future([card], '2026-12-08')).toEqual([]);
    expect(future([card], '2026-12-10')).toEqual([card.id]);
    expect(future([card], '2026-12-14')).toEqual([card.id]);
    expect(future([card], '2026-12-13')).toEqual([]);
  });

  it('shows a recurring card due later from that date on, not before', () => {
    const card = active({ categoryId: 'recurring', recurrence: monThu, dueDate: d('2026-12-10') });
    expect(future([card], '2026-12-08')).toEqual([]);
    expect(future([card], '2026-12-10')).toEqual([card.id]);
    expect(future([card], '2026-12-14')).toEqual([card.id]);
  });

  it('shows an overdue recurring card on its later occurrences only', () => {
    const card = active({ categoryId: 'recurring', recurrence: monThu, dueDate: d('2026-12-03') });
    expect(future([card], '2026-12-08')).toEqual([]);
    expect(future([card], '2026-12-10')).toEqual([card.id]);
  });

  it('a recurring card moved to a one-off date shows there, then on its schedule after it', () => {
    // Moved from Thursday to Saturday (D-091): Saturday, then Monday on its schedule.
    const card = active({
      categoryId: 'recurring',
      recurrence: monThu,
      dueDate: d('2026-12-12'),
      movedFrom: d('2026-12-10'),
    });
    expect(future([card], '2026-12-10')).toEqual([]);
    expect(future([card], '2026-12-12')).toEqual([card.id]);
    expect(future([card], '2026-12-14')).toEqual([card.id]);
  });

  it('a recurring card pulled to today comes back after the occurrence it stands for (D-102)', () => {
    const card = active({
      categoryId: 'recurring',
      recurrence: monThu,
      dueDate: TODAY,
      pulledFrom: d('2026-12-10'),
    });
    expect(future([card], '2026-12-10')).toEqual([]);
    expect(future([card], '2026-12-14')).toEqual([card.id]);
  });

  it('leaves out a recurring card on paused days', () => {
    const card = active({
      categoryId: 'recurring',
      recurrence: monThu,
      dueDate: d('2026-12-10'),
      pauses: [{ from: d('2026-12-09'), until: d('2026-12-14') }],
    });
    expect(future([card], '2026-12-10')).toEqual([]);
    expect(future([card], '2026-12-14')).toEqual([card.id]);
  });

  it('leaves out a Weekly or Monthly card with no schedule (D-173)', () => {
    const card = active({ categoryId: 'recurring', tabId: 'weekly' });
    expect(future([card], '2026-12-08')).toEqual([]);
  });

  it('crosses month and year ends, and the change to summer time', () => {
    const newYear = active({ categoryId: 'oneTime', dueDate: d('2027-01-01') });
    expect(future([newYear], '2027-01-01', d('2026-12-29'))).toEqual([newYear.id]);
    const daily: RecurrenceRule = { ...monThu, freq: 'daily', byWeekday: [] };
    const everyDay = active({
      categoryId: 'recurring',
      recurrence: daily,
      dueDate: d('2026-12-31'),
    });
    expect(future([everyDay], '2027-01-02', d('2026-12-31'))).toEqual([everyDay.id]);
    // US clocks go forward on Sunday 8 March 2026; dates have no time, so nothing shifts.
    const spring = active({
      categoryId: 'recurring',
      recurrence: { ...monThu, start: d('2026-01-01') },
      dueDate: d('2026-03-05'),
    });
    expect(future([spring], '2026-03-09', d('2026-03-05'))).toEqual([spring.id]);
    // A leap day.
    const leap = active({ categoryId: 'oneTime', dueDate: d('2028-02-29') });
    expect(future([leap], '2028-02-29', d('2028-02-27'))).toEqual([leap.id]);
  });

  it('shows nothing for today or a day before it', () => {
    const card = active({ categoryId: 'oneTime', dueDate: TODAY });
    expect(future([card], TODAY)).toEqual([]);
    expect(future([card], '2026-12-06')).toEqual([]);
  });

  it('lays cards out by their area, as on Today (D-182)', () => {
    const evening = active({
      categoryId: 'recurring',
      recurrence: monThu,
      dueDate: d('2026-12-10'),
      dayPart: 'evening',
      dayPlace: 0,
    });
    const morning = active({
      categoryId: 'recurring',
      recurrence: monThu,
      dueDate: d('2026-12-10'),
      dayPart: 'morning',
      dayPlace: 0,
    });
    const call = active({ categoryId: 'oneTime', dueDate: d('2026-12-10') });
    expect(future([evening, call, morning], '2026-12-10')).toEqual([
      morning.id,
      call.id,
      evening.id,
    ]);
  });
});

describe('canFinishAhead (13.6, D-201)', () => {
  it('lets one-time and recurring cards be finished on their own next date', () => {
    const call = active({ categoryId: 'oneTime', dueDate: d('2026-12-08') });
    const laundry = active({
      categoryId: 'recurring',
      recurrence: monThu,
      dueDate: d('2026-12-10'),
    });
    expect(canFinishAhead(call, 'oneTime', d('2026-12-08'), TODAY)).toBe(true);
    expect(canFinishAhead(laundry, 'recurring', d('2026-12-10'), TODAY)).toBe(true);
  });

  it('not a recurring card’s later occurrence, while the one before is still to do', () => {
    const laundry = active({ categoryId: 'recurring', recurrence: monThu, dueDate: TODAY });
    expect(canFinishAhead(laundry, 'recurring', d('2026-12-10'), TODAY)).toBe(false);
  });

  it('a project on its date too (D-202)', () => {
    const hall = active({ categoryId: 'project', dueDate: d('2026-12-08') });
    expect(canFinishAhead(hall, 'project', d('2026-12-08'), TODAY)).toBe(true);
  });

  it('not ideas or daily cards', () => {
    const date = d('2026-12-08');
    for (const kind of ['idea', 'daily'] as const) {
      const card = active({ categoryId: kind, dueDate: date });
      expect(canFinishAhead(card, kind, date, TODAY)).toBe(false);
    }
  });

  it('not on today or a day before, nor a card done or waiting for a new date', () => {
    const today = active({ categoryId: 'oneTime', dueDate: TODAY });
    expect(canFinishAhead(today, 'oneTime', TODAY, TODAY)).toBe(false);
    const done = active({ categoryId: 'oneTime', dueDate: d('2026-12-08'), status: 'done' });
    expect(canFinishAhead(done, 'oneTime', d('2026-12-08'), TODAY)).toBe(false);
    const waiting = active({
      categoryId: 'oneTime',
      dueDate: d('2026-12-08'),
      needsReschedule: true,
    });
    expect(canFinishAhead(waiting, 'oneTime', d('2026-12-08'), TODAY)).toBe(false);
  });
});

describe('pastDay (D-200)', () => {
  const YESTERDAY = d('2026-12-06');
  const ctx = (at: string) => ({ clock: fixedClock(at), newId: sequentialIds(`r${at}`) });
  const mark = (cardId: string, date: string, outcome: CompletionOutcome, at: string) =>
    createCompletion({ cardId, date: d(date), outcome }, ctx(at));

  it('lists what was done and skipped that day, in the order it happened', () => {
    const a = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const b = active({ categoryId: 'oneTime', status: 'done', dueDate: YESTERDAY });
    const c = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const records = [
      mark(b.id, YESTERDAY, 'completed', '2026-12-06T09:00:00Z'),
      mark(a.id, YESTERDAY, 'completed', '2026-12-06T08:00:00Z'),
      mark(c.id, YESTERDAY, 'skipped', '2026-12-06T10:00:00Z'),
      mark(c.id, d('2026-12-05'), 'completed', '2026-12-05T10:00:00Z'),
    ];
    const day = pastDay({
      cards: [a, b, c],
      categories: CATEGORIES,
      records,
      date: YESTERDAY,
      today: TODAY,
    });
    expect(day.done.map((x) => x.id)).toEqual([a.id, b.id]);
    expect(day.skipped.map((x) => x.id)).toEqual([c.id]);
    expect(day.unmarked).toEqual([]);
  });

  it('counts a card marked twice by its latest mark', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const records = [
      mark(card.id, YESTERDAY, 'skipped', '2026-12-06T08:00:00Z'),
      mark(card.id, YESTERDAY, 'completed', '2026-12-06T09:00:00Z'),
    ];
    const day = pastDay({
      cards: [card],
      categories: CATEGORIES,
      records,
      date: YESTERDAY,
      today: TODAY,
    });
    expect(day.done.map((x) => x.id)).toEqual([card.id]);
    expect(day.skipped).toEqual([]);
  });

  it('lists cards due that day with no mark, and those left blank', () => {
    const daily = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const weekly = active({
      categoryId: 'recurring',
      recurrence: monThu,
      dueDate: d('2026-12-10'),
      filedOn: d('2026-11-01'),
    });
    const due = active({ categoryId: 'oneTime', dueDate: d('2026-12-03') });
    const blank = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const records = [mark(blank.id, d('2026-12-03'), 'blank', '2026-12-04T08:00:00Z')];
    const day = pastDay({
      cards: [daily, weekly, due, blank],
      categories: CATEGORIES,
      records,
      date: d('2026-12-03'),
      today: TODAY,
    });
    expect(day.unmarked.map((x) => x.id)).toEqual([daily.id, blank.id, weekly.id, due.id]);
    // Not on a day the recurring card wasn't due.
    const friday = pastDay({
      cards: [weekly],
      categories: CATEGORIES,
      records: [],
      date: d('2026-12-04'),
      today: TODAY,
    });
    expect(friday.unmarked).toEqual([]);
  });

  it('leaves out deleted cards', () => {
    const records = [mark('gone', YESTERDAY, 'completed', '2026-12-06T08:00:00Z')];
    const day = pastDay({
      cards: [],
      categories: CATEGORIES,
      records,
      date: YESTERDAY,
      today: TODAY,
    });
    expect(day).toEqual({ done: [], skipped: [], unmarked: [] });
  });

  it('shows nothing for today or later', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const records = [mark(card.id, TODAY, 'completed', '2026-12-07T08:00:00Z')];
    expect(
      pastDay({ cards: [card], categories: CATEGORIES, records, date: TODAY, today: TODAY }),
    ).toEqual({
      done: [],
      skipped: [],
      unmarked: [],
    });
  });

  it('crosses a month end and a year end', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-20') });
    const records = [mark(card.id, d('2026-12-31'), 'completed', '2026-12-31T08:00:00Z')];
    const day = pastDay({
      cards: [card],
      categories: CATEGORIES,
      records,
      date: d('2026-12-31'),
      today: d('2027-01-02'),
    });
    expect(day.done.map((x) => x.id)).toEqual([card.id]);
    const first = pastDay({
      cards: [card],
      categories: CATEGORIES,
      records,
      date: d('2027-01-01'),
      today: d('2027-01-02'),
    });
    expect(first.unmarked.map((x) => x.id)).toEqual([card.id]);
  });
});
