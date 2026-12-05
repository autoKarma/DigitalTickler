/**
 * Pulling a recurring card to an earlier day (part 7.1, D-102): opened from a later folder
 * (e.g. Saturday), a recurring card can be dropped on an earlier day, today included.
 * Done there, it counts as the occurrence it was pulled from; skipped or left unmarked, it
 * goes back to that day with no skip and no blank.
 */
import { describe, expect, it } from 'vitest';
import type { Card } from '../model/card';
import type { CompletionRecord } from '../model/completion';
import type { LocalDate } from '../model/localDate';
import type { RecurrenceRule } from '../model/recurrence';
import { cardMetrics } from '../metrics/cardMetrics';
import { catchUpItems } from './catchUp';
import { completeCard, fileCard, skipCard } from './actions';
import { saveCardEdits } from './fileNew';
import { folderCards } from './folders';
import { pullCard, pullTabs } from './pull';
import { putBackCard } from './putBack';
import { rollover } from './rollover';
import { moveFromToday, todayCards } from './today';
import { active, CATEGORIES, d, SETTINGS, testCtx } from './testkit';

// Wednesdays and Saturdays. Today is Thursday, Dec 3, 2026 (weeks start on Sunday).
const wedSat: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [3, 6],
  start: d('2026-11-04'),
  end: { type: 'never' },
};
const today = d('2026-12-03');
const ctx = (day: string = today) => testCtx(`${day}T12:00:00Z`);
const saturday = () =>
  active({
    categoryId: 'recurring',
    recurrence: wedSat,
    dueDate: d('2026-12-05'),
    filedOn: today,
  });
const answers = (records: readonly CompletionRecord[]) =>
  records.map((r) => `${r.date} ${r.outcome}`);
const pull = (card: Card, date: string, day: LocalDate = today) =>
  pullCard(card, { date: d(date) }, day, SETTINGS, ctx(day));

describe('pullTabs: where a recurring card can be pulled to', () => {
  it('offers the day tabs from today up to the day before its occurrence', () => {
    expect(pullTabs(saturday(), today, SETTINGS).map((t) => t.id)).toEqual(['thu', 'fri']);
  });

  it('offers every day tab for a card further away (e.g. in Next week)', () => {
    const later = { ...saturday(), dueDate: d('2026-12-12') };
    expect(pullTabs(later, today, SETTINGS).map((t) => t.id)).toEqual([
      'thu',
      'fri',
      'sat',
      'sun',
      'mon',
      'tue',
      'wed',
    ]);
  });

  it('leaves out the day it is on now once pulled, and still stops before the occurrence', () => {
    const pulled = pull(saturday(), '2026-12-04');
    expect(pullTabs(pulled, today, SETTINGS).map((t) => t.id)).toEqual(['thu']);
  });

  it('offers nothing for a card due today or one that does not repeat', () => {
    expect(pullTabs({ ...saturday(), dueDate: today }, today, SETTINGS)).toEqual([]);
    expect(pullTabs({ ...saturday(), recurrence: null }, today, SETTINGS)).toEqual([]);
  });
});

describe('pullCard', () => {
  it('moves the card to the earlier day and remembers the occurrence, with no skip', () => {
    expect(pull(saturday(), '2026-12-04')).toMatchObject({
      dueDate: '2026-12-04',
      pulledFrom: '2026-12-05',
      tabId: null,
      movedFrom: null,
    });
  });

  it('pulls onto a day tab too, today’s included', () => {
    const card = pullCard(saturday(), { tabId: 'thu' }, today, SETTINGS, ctx());
    expect(card).toMatchObject({ dueDate: today, pulledFrom: '2026-12-05' });
  });

  it('pulled again keeps the occurrence it was first pulled from', () => {
    const card = pull(pull(saturday(), '2026-12-04'), '2026-12-03');
    expect(card).toMatchObject({ dueDate: today, pulledFrom: '2026-12-05' });
  });

  it('refuses a day that is not earlier, a past day, or a card that does not repeat', () => {
    expect(() => pull(saturday(), '2026-12-05')).toThrow(RangeError);
    expect(() => pull(saturday(), '2026-12-02')).toThrow(RangeError);
    expect(() => pull({ ...saturday(), recurrence: null }, '2026-12-04')).toThrow(RangeError);
    expect(() => pullCard(saturday(), { tabId: 'someday' }, today, SETTINGS, ctx())).toThrow(
      RangeError,
    );
  });

  it('puts the card behind the earlier tab: Today shows it, Saturday’s folder no longer does', () => {
    const card = pull(saturday(), today);
    const input = { cards: [card], categories: CATEGORIES, today, settings: SETTINGS };
    expect(todayCards({ ...input, records: [] }).map((c) => c.id)).toEqual([card.id]);
    expect(folderCards(input, 'sat')).toEqual([]);
  });
});

describe('done on the earlier day', () => {
  it('counts on the occurrence it was pulled from, and moves on to the next one', () => {
    const { card, records } = completeCard(pull(saturday(), today), 'recurring', today, ctx());
    expect(answers(records)).toEqual(['2026-12-05 completed']);
    expect(card).toMatchObject({ dueDate: '2026-12-09', pulledFrom: null });
  });

  it('pulled onto another earlier day and done there, the same', () => {
    const pulled = pull(saturday(), '2026-12-04');
    const { card, records } = completeCard(pulled, 'recurring', d('2026-12-04'), ctx('2026-12-04'));
    expect(answers(records)).toEqual(['2026-12-05 completed']);
    expect(card.dueDate).toBe('2026-12-09');
  });

  it('across a month boundary: pulled from Wednesday, Dec 2 back to Monday, Nov 30', () => {
    const monday = d('2026-11-30');
    const wed = { ...saturday(), dueDate: d('2026-12-02') };
    const { card, records } = completeCard(
      pull(wed, monday, monday),
      'recurring',
      monday,
      ctx(monday),
    );
    expect(answers(records)).toEqual(['2026-12-02 completed']);
    expect(card.dueDate).toBe('2026-12-05');
  });

  it('across a year boundary: pulled from Saturday, Jan 2 to Wednesday, Dec 30', () => {
    const wed = d('2026-12-30');
    // Wednesday is the regular day itself here; the card is due on the Saturday after it.
    const sat = { ...saturday(), dueDate: d('2027-01-02') };
    const { card, records } = completeCard(pull(sat, wed, wed), 'recurring', wed, ctx(wed));
    expect(answers(records)).toEqual(['2027-01-02 completed']);
    expect(card.dueDate).toBe('2027-01-06');
  });

  it('shows one completed square, on the occurrence’s day, not the day it was done', () => {
    const pulled = pull(saturday(), today);
    const { card, records } = completeCard(pulled, 'recurring', today, ctx());
    const m = cardMetrics({
      card,
      kind: 'recurring',
      records,
      settings: {
        enabled: true,
        resetInterval: 'auto',
        completeColor: null,
        skipColor: null,
        display: 'ratio',
      },
      today: d('2026-12-05'),
    });
    expect(m?.type === 'grid' && m.cells.filter((c) => c.date >= today)).toEqual([
      { date: d('2026-12-05'), state: 'completed' },
    ]);
  });
});

describe('skipped or left unmarked on the earlier day', () => {
  it('skipped: it goes back to its usual day, with no skip', () => {
    const { card, records } = skipCard(pull(saturday(), today), 'recurring', today, ctx());
    expect(records).toEqual([]);
    expect(card).toMatchObject({ dueDate: '2026-12-05', pulledFrom: null });
  });

  it('untouched when the day ends: rollover puts it back on its usual day, no record', () => {
    const card = pull(saturday(), today);
    const result = rollover(
      {
        cards: [card],
        categories: CATEGORIES,
        records: [],
        lastOpened: today,
        today: d('2026-12-04'),
      },
      ctx('2026-12-04'),
    );
    expect(result.records).toEqual([]);
    expect(result.cards).toEqual([
      expect.objectContaining({ id: card.id, dueDate: '2026-12-05', pulledFrom: null }),
    ]);
    // The day it was pulled to is not a day it was due: catch-up doesn't offer it.
    expect(result.catchUp).toEqual([]);
  });

  it('untouched until after its usual day: it moves on from there as usual', () => {
    const card = pull(saturday(), today);
    const result = rollover(
      {
        cards: [card],
        categories: CATEGORIES,
        records: [],
        lastOpened: today,
        today: d('2026-12-07'),
      },
      ctx('2026-12-07'),
    );
    expect(result.cards).toEqual([
      expect.objectContaining({ dueDate: '2026-12-09', pulledFrom: null }),
    ]);
    // Saturday itself passed unanswered, so catch-up offers Saturday (not Thursday).
    expect(result.catchUp).toEqual([{ cardId: card.id, date: '2026-12-05' }]);
  });

  it('catch-up never offers the day it was pulled to', () => {
    const card = pull(saturday(), today);
    const items = catchUpItems({
      cards: [card],
      categories: CATEGORIES,
      records: [],
      today: d('2026-12-04'),
    });
    expect(items.map((i) => i.date)).not.toContain(today);
  });
});

describe('moving a pulled card off Today', () => {
  const pulled = () => pull(saturday(), today);
  const move = (card: Card, date: string) =>
    moveFromToday(card, 'recurring', { date: d(date) }, today, SETTINGS, ctx());

  it('to a day before its usual one pulls it there instead, with no skip', () => {
    const { card, records } = move(pulled(), '2026-12-04');
    expect(records).toEqual([]);
    expect(card).toMatchObject({ dueDate: '2026-12-04', pulledFrom: '2026-12-05' });
  });

  it('to its usual day sends it back there, with no skip', () => {
    const { card, records } = move(pulled(), '2026-12-05');
    expect(records).toEqual([]);
    expect(card).toMatchObject({ dueDate: '2026-12-05', pulledFrom: null });
  });

  it('past its usual day moves its occurrence on as usual: a skip on that day', () => {
    const { card, records } = move(pulled(), '2026-12-07');
    expect(answers(records)).toEqual(['2026-12-05 skipped']);
    expect(card).toMatchObject({ dueDate: '2026-12-07', pulledFrom: null });
  });
});

describe('the pull ends when the card is filed again', () => {
  it('filed in another folder', () => {
    const card = fileCard(pull(saturday(), today), { tabId: 'someday' }, today, SETTINGS, ctx());
    expect(card.pulledFrom).toBeNull();
  });

  it('its schedule edited', () => {
    const before = pull(saturday(), today);
    const mondays: RecurrenceRule = { ...wedSat, byWeekday: [1] };
    const after: Card = { ...before, recurrence: mondays };
    const result = saveCardEdits(before, after, 'recurring', today, SETTINGS, ctx());
    expect(result.ok && result.card.pulledFrom).toBeNull();
  });

  it('but not when it is put back on Today after being done there', () => {
    const before = pull(saturday(), today);
    const done = completeCard(before, 'recurring', today, ctx()).card;
    expect(putBackCard(done, before, ctx())).toMatchObject({
      dueDate: today,
      pulledFrom: '2026-12-05',
    });
  });
});
