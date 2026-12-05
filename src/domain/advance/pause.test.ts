/**
 * Pausing a daily or recurring card by moving it (part 7.2c, D-136, D-139). Today is
 * Thursday, Dec 3, 2026 (weeks start on Sunday).
 */
import { describe, expect, it } from 'vitest';
import { cardMetrics } from '../metrics/cardMetrics';
import type { Card } from '../model/card';
import { createCompletion, type CompletionRecord } from '../model/completion';
import type { RecurrenceRule } from '../model/recurrence';
import { defaultSettings } from '../model/settings';
import { completeCard } from './actions';
import { catchUpItems } from './catchUp';
import { saveCardEdits } from './fileNew';
import { folderCards } from './folders';
import { activePause, endPause, isPausedOn, pauseCard, pauseDate, resumeCard } from './pause';
import { rollover } from './rollover';
import { todayCards } from './today';
import { active, CATEGORIES, d, SETTINGS, testCtx } from './testkit';

const today = d('2026-12-03');
const ctx = (day: string = today) => testCtx(`${day}T12:00:00Z`);
const saturdays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [6],
  start: d('2026-11-07'),
  end: { type: 'never' },
};
const daily = () => active({ categoryId: 'daily', filedOn: d('2026-11-01') });
const recurring = () =>
  active({
    categoryId: 'recurring',
    recurrence: saturdays,
    dueDate: d('2026-12-05'),
    filedOn: d('2026-11-01'),
  });
const pause = (from: string, until: string | null) => ({
  from: d(from),
  until: until === null ? null : d(until),
});

describe('pauseDate', () => {
  it('a date, a day tab’s date, a dated folder’s first day, or none for Someday', () => {
    expect(pauseDate({ date: d('2026-12-19') }, today, SETTINGS)).toBe('2026-12-19');
    expect(pauseDate({ tabId: 'sat' }, today, SETTINGS)).toBe('2026-12-05');
    expect(pauseDate({ tabId: 'nextWeek' }, today, SETTINGS)).toBe('2026-12-10');
    expect(pauseDate({ tabId: 'someday' }, today, SETTINGS)).toBeNull();
  });
});

describe('pauseCard', () => {
  it('pauses a daily card until a day: off Today until then, back every day from it', () => {
    const card = pauseCard(daily(), 'daily', { date: d('2026-12-08') }, today, SETTINGS, ctx());
    expect(card.pauses).toEqual([pause('2026-12-03', '2026-12-08')]);
    expect(activePause(card, today)).toEqual(pause('2026-12-03', '2026-12-08'));
    const on = (day: string) =>
      todayCards({
        cards: [card],
        categories: CATEGORIES,
        records: [],
        today: d(day),
        settings: SETTINGS,
      });
    expect(on('2026-12-03')).toEqual([]);
    expect(on('2026-12-07')).toEqual([]);
    expect(on('2026-12-08')).toHaveLength(1);
    expect(on('2026-12-09')).toHaveLength(1);
  });

  it('pauses a daily card in Someday until it is moved to a day', () => {
    const card = pauseCard(daily(), 'daily', { tabId: 'someday' }, today, SETTINGS, ctx());
    expect(card).toMatchObject({
      tabId: 'someday',
      dueDate: null,
      pauses: [pause('2026-12-03', null)],
    });
    expect(
      folderCards({ cards: [card], categories: CATEGORIES, today, settings: SETTINGS }, 'someday'),
    ).toHaveLength(1);
    expect(isPausedOn(card, d('2027-06-01'))).toBe(true);
  });

  it('pauses a recurring card until a day, where it comes up and carries on', () => {
    const card = pauseCard(
      recurring(),
      'recurring',
      { date: d('2026-12-16') },
      today,
      SETTINGS,
      ctx(),
    );
    expect(card).toMatchObject({ dueDate: '2026-12-16', tabId: null });
    // Done on Wednesday the 16th: on to its next Saturday.
    const done = completeCard(card, 'recurring', d('2026-12-16'), ctx('2026-12-16'));
    expect(done.card.dueDate).toBe('2026-12-19');
    expect(done.records[0]?.date).toBe('2026-12-16');
  });

  it('pausing a paused card again keeps when the pause started', () => {
    const once = pauseCard(daily(), 'daily', { tabId: 'someday' }, today, SETTINGS, ctx());
    const later = d('2026-12-10');
    const again = pauseCard(once, 'daily', { date: d('2026-12-20') }, later, SETTINGS, ctx(later));
    expect(again.pauses).toEqual([pause('2026-12-03', '2026-12-20')]);
    expect(again.tabId).toBeNull();
  });

  it('a later pause adds to the history', () => {
    const first = { ...daily(), pauses: [pause('2026-11-10', '2026-11-12')] };
    const card = pauseCard(first, 'daily', { tabId: 'someday' }, today, SETTINGS, ctx());
    expect(card.pauses).toEqual([pause('2026-11-10', '2026-11-12'), pause('2026-12-03', null)]);
  });

  it('moved to today or earlier, it is not paused: a paused card resumes', () => {
    const paused = pauseCard(
      daily(),
      'daily',
      { tabId: 'someday' },
      d('2026-12-01'),
      SETTINGS,
      ctx(),
    );
    const back = pauseCard(paused, 'daily', { date: today }, today, SETTINGS, ctx());
    expect(back).toMatchObject({
      tabId: null,
      dueDate: null,
      pauses: [pause('2026-12-01', '2026-12-03')],
    });
    expect(activePause(back, today)).toBeNull();
  });

  it('brings a done, archived or pulled card back active, and Archive archives', () => {
    const archived = {
      ...recurring(),
      status: 'archived' as const,
      tabId: 'archive',
      dueDate: null,
    };
    const card = pauseCard(archived, 'recurring', { tabId: 'someday' }, today, SETTINGS, ctx());
    expect(card).toMatchObject({ status: 'active', tabId: 'someday', pulledFrom: null });
    const pulled = { ...recurring(), pulledFrom: d('2026-12-05'), dueDate: today };
    expect(
      pauseCard(pulled, 'recurring', { tabId: 'someday' }, today, SETTINGS, ctx()).pulledFrom,
    ).toBeNull();
    const gone = pauseCard(recurring(), 'recurring', { tabId: 'archive' }, today, SETTINGS, ctx());
    expect(gone).toMatchObject({ status: 'archived', pauses: [] });
  });
});

describe('resumeCard and endPause', () => {
  it('a daily card is back on Today from today', () => {
    const paused = pauseCard(
      daily(),
      'daily',
      { date: d('2026-12-20') },
      d('2026-11-30'),
      SETTINGS,
      ctx(),
    );
    const back = resumeCard(paused, 'daily', today, ctx());
    expect(back).toMatchObject({
      dueDate: null,
      tabId: null,
      pauses: [pause('2026-11-30', '2026-12-03')],
    });
  });

  it('a recurring card comes up on its next date from today', () => {
    const paused = pauseCard(
      recurring(),
      'recurring',
      { tabId: 'someday' },
      d('2026-11-30'),
      SETTINGS,
      ctx(),
    );
    expect(resumeCard(paused, 'recurring', today, ctx())).toMatchObject({
      dueDate: '2026-12-05',
      tabId: null,
      pauses: [pause('2026-11-30', '2026-12-03')],
    });
  });

  it('a pause started today is taken away rather than kept with no days', () => {
    const paused = pauseCard(daily(), 'daily', { tabId: 'someday' }, today, SETTINGS, ctx());
    expect(endPause(paused, today).pauses).toEqual([]);
  });

  it('leaves a card that is not paused as it is', () => {
    const card = { ...daily(), pauses: [pause('2026-11-01', '2026-11-05')] };
    expect(endPause(card, today)).toBe(card);
    expect(resumeCard(card, 'daily', today, ctx()).pauses).toEqual(card.pauses);
  });

  it('a recurring card whose schedule ended is done when it resumes', () => {
    const ended = { ...saturdays, end: { type: 'until' as const, date: d('2026-11-30') } };
    const paused = {
      ...recurring(),
      recurrence: ended,
      dueDate: null,
      tabId: 'someday',
      pauses: [pause('2026-11-20', null)],
    };
    expect(resumeCard(paused, 'recurring', today, ctx()).status).toBe('done');
  });
});

describe('editing a paused card', () => {
  it('a new title keeps it paused where it is', () => {
    const paused = pauseCard(daily(), 'daily', { tabId: 'someday' }, today, SETTINGS, ctx());
    const saved = saveCardEdits(
      paused,
      { ...paused, title: 'Stretch' },
      'daily',
      today,
      SETTINGS,
      ctx(),
    );
    expect(saved).toMatchObject({ ok: true, card: { title: 'Stretch', tabId: 'someday' } });
    if (saved.ok) expect(activePause(saved.card, today)).not.toBeNull();
  });

  it('a new schedule resumes it', () => {
    const paused = pauseCard(
      recurring(),
      'recurring',
      { tabId: 'someday' },
      d('2026-11-30'),
      SETTINGS,
      ctx(),
    );
    const fridays: RecurrenceRule = { ...saturdays, byWeekday: [5] };
    const saved = saveCardEdits(
      paused,
      { ...paused, recurrence: fridays },
      'recurring',
      today,
      SETTINGS,
      ctx(),
    );
    expect(saved).toMatchObject({
      ok: true,
      card: { dueDate: '2026-12-04', tabId: null, pauses: [pause('2026-11-30', '2026-12-03')] },
    });
  });
});

describe('paused days and the rest of the app', () => {
  const record = (card: Card, date: string, outcome: 'completed' | 'skipped'): CompletionRecord =>
    createCompletion({ cardId: card.id, date: d(date), outcome }, ctx());

  it('metrics leave paused days out: no squares, not counted', () => {
    const card = {
      ...daily(),
      filedOn: d('2026-12-01'),
      pauses: [pause('2026-12-02', '2026-12-03')],
    };
    const metrics = cardMetrics({
      card,
      kind: 'daily',
      records: [record(card, '2026-12-01', 'completed')],
      settings: defaultSettings().metrics,
      today,
    });
    expect(metrics?.type === 'grid' && metrics.cells.map((c) => c.date)).toEqual([
      '2026-12-01',
      '2026-12-03',
    ]);
    expect(metrics).toMatchObject({ completed: 1, tracked: 1 });
  });

  it('a recurring card’s occurrences in a pause are left out, and a paused today has no square', () => {
    const card = pauseCard(
      recurring(),
      'recurring',
      { tabId: 'someday' },
      d('2026-11-25'),
      SETTINGS,
      ctx(),
    );
    const metrics = cardMetrics({
      card,
      kind: 'recurring',
      records: [],
      settings: defaultSettings().metrics,
      today: d('2026-12-12'),
    });
    expect(metrics?.type === 'grid' && metrics.cells.map((c) => c.date)).toEqual([
      '2026-11-07',
      '2026-11-14',
      '2026-11-21',
    ]);
  });

  it('catch-up offers no paused days', () => {
    const card = {
      ...daily(),
      filedOn: d('2026-11-28'),
      pauses: [pause('2026-11-30', '2026-12-02')],
    };
    const items = catchUpItems({
      cards: [card],
      categories: CATEGORIES,
      records: [],
      today,
      from: undefined,
    });
    expect(items.map((i) => i.date)).toEqual(['2026-11-28', '2026-11-29', '2026-12-02']);
  });

  it('rollover: a daily card back from its pause drops the date it was paused till', () => {
    const card = pauseCard(daily(), 'daily', { date: d('2026-12-05') }, today, SETTINGS, ctx());
    const day = d('2026-12-06');
    const result = rollover(
      { cards: [card], categories: CATEGORIES, records: [], lastOpened: today, today: day },
      ctx(day),
    );
    expect(result.cards[0]).toMatchObject({ dueDate: null, tabId: null });
  });

  it('rollover: a recurring card whose day passed unanswered moves on to its next date', () => {
    const card = pauseCard(
      recurring(),
      'recurring',
      { date: d('2026-12-16') },
      today,
      SETTINGS,
      ctx(),
    );
    const day = d('2026-12-17');
    const result = rollover(
      { cards: [card], categories: CATEGORIES, records: [], lastOpened: today, today: day },
      ctx(day),
    );
    expect(result.cards[0]?.dueDate).toBe('2026-12-19');
  });
});
