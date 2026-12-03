import { describe, expect, it } from 'vitest';
import { createCompletion } from '../model/completion';
import { createCustomCategory } from '../model/category';
import { CATEGORIES, SETTINGS, active, d, testCtx } from './testkit';
import {
  condenseTable,
  emptyTable,
  rescheduleSkipped,
  tableAfterComplete,
  tableAfterUndo,
  tableFor,
  tableSlots,
  todayCards,
} from './today';

// Thursday.
const today = d('2026-12-03');
const ctx = testCtx('2026-12-03T12:00:00Z');

function onToday(cards: Parameters<typeof todayCards>[0]['cards'], records = [] as never[]) {
  return todayCards({ cards, categories: CATEGORIES, records, today, settings: SETTINGS });
}

describe('todayCards', () => {
  it('shows daily cards, cards dated today and overdue cards, and nothing else', () => {
    const daily = active({ categoryId: 'daily' });
    const dueToday = active({ categoryId: 'oneTime', dueDate: today });
    const overdue = active({ categoryId: 'oneTime', dueDate: d('2026-11-30') });
    const tomorrow = active({ categoryId: 'oneTime', dueDate: d('2026-12-04') });
    const nextWeek = active({ categoryId: 'oneTime', tabId: 'nextWeek' });
    const done = active({ categoryId: 'oneTime', dueDate: today, status: 'done' });
    const draft = active({ categoryId: 'oneTime', dueDate: today, status: 'draft' });
    const ids = onToday([daily, dueToday, overdue, tomorrow, nextWeek, done, draft]).map(
      (c) => c.id,
    );
    expect(ids.sort()).toEqual([daily.id, dueToday.id, overdue.id].sort());
  });

  it('shows a card filed by hand behind the Thursday tab', () => {
    const behindTab = active({ categoryId: 'oneTime', tabId: 'thu' });
    expect(onToday([behindTab])).toEqual([behindTab]);
  });

  it('shows one-time cards still waiting for a new date', () => {
    const waiting = active({ categoryId: 'oneTime', tabId: 'nextWeek', needsReschedule: true });
    expect(onToday([waiting])).toEqual([waiting]);
  });

  it('hides a daily card once it has an outcome for today, but not one from yesterday', () => {
    const doneToday = active({ categoryId: 'daily' });
    const doneYesterday = active({ categoryId: 'daily' });
    const records = [
      createCompletion({ cardId: doneToday.id, date: today, outcome: 'skipped' }, ctx),
      createCompletion(
        { cardId: doneYesterday.id, date: d('2026-12-02'), outcome: 'completed' },
        ctx,
      ),
    ];
    const cards = todayCards({
      cards: [doneToday, doneYesterday],
      categories: CATEGORIES,
      records,
      today,
      settings: SETTINGS,
    });
    expect(cards).toEqual([doneYesterday]);
  });

  it('orders daily, recurring, one-time, project, then idea cards, oldest first within each', () => {
    const idea = active({ categoryId: 'idea', dueDate: today });
    const project = active({ categoryId: 'project', dueDate: today });
    const later = {
      ...active({ categoryId: 'oneTime', dueDate: today }),
      createdAt: '2026-12-02T13:00:00.000Z',
    };
    const earlier = {
      ...active({ categoryId: 'oneTime', dueDate: today }),
      createdAt: '2026-12-01T09:00:00.000Z',
    };
    const recurring = active({
      categoryId: 'recurring',
      dueDate: today,
      recurrence: { freq: 'daily', interval: 1, start: today, end: { type: 'never' } },
    });
    const daily = active({ categoryId: 'daily' });
    expect(onToday([idea, project, later, earlier, recurring, daily])).toEqual([
      daily,
      recurring,
      earlier,
      later,
      project,
      idea,
    ]);
  });

  it('orders custom categories by the kind they behave like', () => {
    const errands = createCustomCategory(
      { name: 'Errands', kind: 'oneTime', color: '#ffeedd', order: 10 },
      ctx,
    );
    const errand = active({ categoryId: errands.id, dueDate: today });
    const daily = active({ categoryId: 'daily' });
    const cards = todayCards({
      cards: [errand, daily],
      categories: [...CATEGORIES, errands],
      records: [],
      today,
      settings: SETTINGS,
    });
    expect(cards).toEqual([daily, errand]);
  });

  it('leaves out cards whose category no longer exists', () => {
    expect(onToday([active({ categoryId: 'gone', dueDate: today })])).toEqual([]);
  });
});

describe('tableSlots', () => {
  it('puts each gap where its card was, in the same order as the cards', () => {
    const a = {
      ...active({ categoryId: 'oneTime', dueDate: today }),
      createdAt: '2026-12-01T01:00:00.000Z',
    };
    const b = {
      ...active({ categoryId: 'oneTime', dueDate: today }),
      createdAt: '2026-12-01T02:00:00.000Z',
    };
    const c = {
      ...active({ categoryId: 'oneTime', dueDate: today }),
      createdAt: '2026-12-01T03:00:00.000Z',
    };
    const doneB = { ...b, status: 'done' as const };
    const slots = tableSlots([a, c], [doneB], CATEGORIES);
    expect(slots).toEqual([
      { card: a, gap: false },
      { card: doneB, gap: true },
      { card: c, gap: false },
    ]);
  });

  it('places a daily card’s gap with the daily cards', () => {
    const oneTime = active({ categoryId: 'oneTime', dueDate: today });
    const daily = active({ categoryId: 'daily' });
    expect(tableSlots([oneTime], [daily], CATEGORIES).map((s) => s.gap)).toEqual([true, false]);
  });

  it('never shows a card both as a gap and on the table', () => {
    const a = active({ categoryId: 'oneTime', dueDate: today });
    expect(tableSlots([a], [a], CATEGORIES)).toEqual([{ card: a, gap: false }]);
  });
});

describe('the table of the day', () => {
  it('starts empty, and starts again on a new day', () => {
    expect(tableFor(null, today)).toEqual(emptyTable(today));
    const yesterday = { date: d('2026-12-02'), gaps: ['a'], done: ['a'] };
    expect(tableFor(yesterday, today)).toEqual({ date: today, gaps: [], done: [] });
    const sameDay = { date: today, gaps: ['a'], done: ['a'] };
    expect(tableFor(sameDay, today)).toBe(sameDay);
  });

  it('adds a completed card to the pile, with a gap unless asked not to', () => {
    const table = tableAfterComplete(emptyTable(today), 'a', true);
    expect(table).toEqual({ date: today, gaps: ['a'], done: ['a'] });
    expect(tableAfterComplete(table, 'b', false)).toEqual({
      date: today,
      gaps: ['a'],
      done: ['a', 'b'],
    });
    // The same card twice (e.g. complete, undo, complete) is listed once.
    expect(tableAfterComplete(table, 'a', true)).toEqual(table);
  });

  it('takes a card back off the pile and closes its gap on Undo', () => {
    const table = tableAfterComplete(tableAfterComplete(emptyTable(today), 'a', true), 'b', true);
    expect(tableAfterUndo(table, 'a')).toEqual({ date: today, gaps: ['b'], done: ['b'] });
  });

  it('condenses: the gaps close and the pile stays', () => {
    const table = tableAfterComplete(emptyTable(today), 'a', true);
    expect(condenseTable(table)).toEqual({ date: today, gaps: [], done: ['a'] });
  });
});

describe('rescheduleSkipped', () => {
  const card = () => active({ categoryId: 'oneTime', dueDate: today });

  it('records a skip for today and files the card on the new date', () => {
    const before = card();
    const { card: after, records } = rescheduleSkipped(
      before,
      'oneTime',
      { date: d('2026-12-08') },
      today,
      SETTINGS,
      ctx,
    );
    expect(after).toMatchObject({
      dueDate: '2026-12-08',
      tabId: null,
      needsReschedule: false,
      filedOn: today,
      status: 'active',
    });
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ cardId: before.id, date: today, outcome: 'skipped' });
  });

  it('files the card undated behind a range tab', () => {
    const { card: after } = rescheduleSkipped(
      card(),
      'oneTime',
      { tabId: 'nextWeek' },
      today,
      SETTINGS,
      ctx,
    );
    expect(after).toMatchObject({ dueDate: null, tabId: 'nextWeek', needsReschedule: false });
  });

  it("fills in a day tab's date", () => {
    const { card: after } = rescheduleSkipped(
      card(),
      'oneTime',
      { tabId: 'sat' },
      today,
      SETTINGS,
      ctx,
    );
    expect(after).toMatchObject({ dueDate: '2026-12-05', tabId: null });
  });

  it('refuses to put the card back on today', () => {
    expect(() =>
      rescheduleSkipped(card(), 'oneTime', { date: today }, today, SETTINGS, ctx),
    ).toThrow(RangeError);
    expect(() =>
      rescheduleSkipped(card(), 'oneTime', { date: d('2026-12-01') }, today, SETTINGS, ctx),
    ).toThrow(RangeError);
    expect(() =>
      rescheduleSkipped(card(), 'oneTime', { tabId: 'thu' }, today, SETTINGS, ctx),
    ).toThrow(RangeError);
  });

  it('only reschedules one-time cards', () => {
    const daily = active({ categoryId: 'daily' });
    expect(() =>
      rescheduleSkipped(daily, 'daily', { tabId: 'nextWeek' }, today, SETTINGS, ctx),
    ).toThrow();
  });
});
