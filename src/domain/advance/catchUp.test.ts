import { describe, expect, it } from 'vitest';
import type { Card } from '../model/card';
import { createCompletion } from '../model/completion';
import type { RecurrenceRule } from '../model/recurrence';
import type { FileTarget } from './actions';
import {
  catchUpItems,
  catchUpOutcome,
  catchUpMove,
  reopenCard,
  type CatchUpInput,
} from './catchUp';
import { rollover } from './rollover';
import { active, CATEGORIES, d, SETTINGS, testCtx } from './testkit';

const TODAY = d('2026-12-07'); // a Monday

function items(cards: Card[], overrides: Partial<CatchUpInput> = {}) {
  return catchUpItems({ cards, categories: CATEGORIES, records: [], today: TODAY, ...overrides });
}

const weekly: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [1, 4],
  start: d('2026-11-02'),
  end: { type: 'never' },
};

describe('catchUpItems (WL 8.8)', () => {
  it('offers missed one-time cards on the day they were due (D-084)', () => {
    const due = active({ categoryId: 'oneTime', dueDate: d('2026-12-04') });
    const today = active({ categoryId: 'oneTime', dueDate: TODAY });
    const later = active({ categoryId: 'oneTime', dueDate: d('2026-12-09') });
    expect(items([due, today, later])).toEqual([{ cardId: due.id, date: '2026-12-04' }]);
  });

  it('leaves out one-time cards due more than 7 days ago, and finished ones', () => {
    const old = active({ categoryId: 'oneTime', dueDate: d('2026-11-29') });
    const edge = active({ categoryId: 'oneTime', dueDate: d('2026-11-30') });
    const finished = active({
      categoryId: 'oneTime',
      dueDate: d('2026-12-04'),
      status: 'done',
      doneAt: 'x',
    });
    expect(items([old, edge, finished])).toEqual([{ cardId: edge.id, date: '2026-11-30' }]);
  });

  it('ideas, projects and undated one-time cards are never offered', () => {
    const cards = [
      active({ categoryId: 'idea', dueDate: d('2026-12-04') }),
      active({ categoryId: 'project', dueDate: d('2026-12-04') }),
      active({ categoryId: 'oneTime', tabId: 'nextWeek', filedOn: d('2026-12-01') }),
    ];
    expect(items(cards)).toEqual([]);
  });

  it('offers nothing before the day catch-up was last finished (D-084)', () => {
    const daily = active({ categoryId: 'daily', filedOn: d('2026-11-01') });
    const recurring = active({
      categoryId: 'recurring',
      recurrence: weekly,
      dueDate: TODAY,
      filedOn: d('2026-11-02'),
    });
    const oneTime = active({ categoryId: 'oneTime', dueDate: d('2026-12-03') });
    expect(items([daily, recurring, oneTime], { from: d('2026-12-05') })).toEqual([
      { cardId: daily.id, date: '2026-12-05' },
      { cardId: daily.id, date: '2026-12-06' },
    ]);
    expect(items([daily, recurring, oneTime], { from: TODAY })).toEqual([]);
  });

  it('lists the days oldest first', () => {
    const a = active({ categoryId: 'oneTime', dueDate: d('2026-12-05') });
    const b = active({ categoryId: 'daily', filedOn: d('2026-12-04') });
    expect(items([a, b]).map((i) => i.date)).toEqual([
      '2026-12-04',
      '2026-12-05',
      '2026-12-05',
      '2026-12-06',
    ]);
  });

  it('skips days that already have an outcome', () => {
    const daily = active({ categoryId: 'daily', filedOn: d('2026-12-05') });
    const records = [
      createCompletion({ cardId: daily.id, date: d('2026-12-05'), outcome: 'skipped' }, testCtx()),
    ];
    expect(items([daily], { records })).toEqual([{ cardId: daily.id, date: '2026-12-06' }]);
  });

  it('rollover offers the same list, starting from catchUpFrom', () => {
    const daily = active({ categoryId: 'daily', filedOn: d('2026-11-01') });
    const oneTime = active({ categoryId: 'oneTime', dueDate: d('2026-12-06') });
    const result = rollover(
      {
        cards: [daily, oneTime],
        categories: CATEGORIES,
        records: [],
        lastOpened: d('2026-12-06'),
        today: TODAY,
        catchUpFrom: d('2026-12-06'),
      },
      testCtx(),
    );
    expect(result.catchUp).toEqual([
      { cardId: daily.id, date: '2026-12-06' },
      { cardId: oneTime.id, date: '2026-12-06' },
    ]);
  });
});

describe('catchUpOutcome', () => {
  it('daily and recurring: records the past day and leaves the card as it is', () => {
    const daily = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const result = catchUpOutcome(daily, 'daily', d('2026-12-05'), 'skipped', testCtx());
    expect(result.card).toBe(daily);
    expect(result.records).toMatchObject([
      { cardId: daily.id, date: '2026-12-05', outcome: 'skipped' },
    ]);
  });

  it('one-time: done that day finishes the card, dated the day it was due', () => {
    const card = active({ categoryId: 'oneTime', dueDate: d('2026-12-04') });
    const result = catchUpOutcome(card, 'oneTime', d('2026-12-04'), 'completed', testCtx());
    expect(result.card).toMatchObject({ status: 'done', doneAt: '2026-12-02T12:00:00.000Z' });
    expect(result.records).toMatchObject([{ date: '2026-12-04', outcome: 'completed' }]);
  });

  it('one-time cards can only be marked done', () => {
    const card = active({ categoryId: 'oneTime', dueDate: d('2026-12-04') });
    expect(() => catchUpOutcome(card, 'oneTime', d('2026-12-04'), 'skipped', testCtx())).toThrow(
      RangeError,
    );
    const idea = active({ categoryId: 'idea' });
    expect(() => catchUpOutcome(idea, 'idea', d('2026-12-04'), 'completed', testCtx())).toThrow(
      RangeError,
    );
  });

  it('reopenCard puts a finished card back, keeping its date', () => {
    const card = active({ categoryId: 'oneTime', dueDate: d('2026-12-04') });
    const done = catchUpOutcome(card, 'oneTime', d('2026-12-04'), 'completed', testCtx()).card;
    expect(reopenCard(done, testCtx())).toMatchObject({
      status: 'active',
      doneAt: null,
      dueDate: '2026-12-04',
    });
  });
});

describe('catchUpMove (D-087)', () => {
  const move = (card: Card, kind: Parameters<typeof catchUpMove>[1], target: FileTarget) =>
    catchUpMove(card, kind, d('2026-12-04'), target, TODAY, SETTINGS, testCtx());

  it('one-time: files it later, with the skip on the day it was due', () => {
    const card = active({ categoryId: 'oneTime', dueDate: d('2026-12-04') });
    const result = move(card, 'oneTime', { tabId: 'nextWeek' });
    expect(result.card).toMatchObject({ tabId: 'nextWeek', dueDate: null, filedOn: TODAY });
    expect(result.records).toMatchObject([{ date: '2026-12-04', outcome: 'skipped' }]);
  });

  it('daily: that day is skipped and the card is unchanged', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const result = move(card, 'daily', { tabId: 'nextWeek' });
    expect(result.card).toBe(card);
    expect(result.records).toMatchObject([{ date: '2026-12-04', outcome: 'skipped' }]);
  });

  it('recurring: the missed day is skipped and it is done on the new date instead', () => {
    const card = active({
      categoryId: 'recurring',
      recurrence: weekly,
      dueDate: d('2026-12-10'),
      filedOn: d('2026-11-02'),
    });
    const result = move(card, 'recurring', { date: d('2026-12-09') });
    expect(result.card.dueDate).toBe('2026-12-09');
    expect(result.records).toMatchObject([{ date: '2026-12-04', outcome: 'skipped' }]);
  });

  it('can’t go to today or earlier, and ideas have nothing to catch up', () => {
    const card = active({ categoryId: 'oneTime', dueDate: d('2026-12-04') });
    expect(() => move(card, 'oneTime', { date: TODAY })).toThrow(RangeError);
    expect(() => move(active({ categoryId: 'idea' }), 'idea', { tabId: 'nextWeek' })).toThrow(
      RangeError,
    );
  });
});
