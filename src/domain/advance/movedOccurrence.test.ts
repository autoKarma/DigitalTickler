/**
 * A recurring occurrence moved to an earlier day than its next regular one (D-091): the skip
 * is only for now, and done on the new day it becomes a completion.
 */
import { describe, expect, it } from 'vitest';
import type { Card } from '../model/card';
import type { CompletionRecord } from '../model/completion';
import type { LocalDate } from '../model/localDate';
import type { RecurrenceRule } from '../model/recurrence';
import { cardMetrics } from '../metrics/cardMetrics';
import { completeCard, fileCard, pendingMove, skipCard } from './actions';
import { catchUpMove } from './catchUp';
import { saveCardEdits } from './fileNew';
import { rollover } from './rollover';
import { moveFromToday, movedFromFor } from './today';
import { active, CATEGORIES, d, SETTINGS, testCtx } from './testkit';

// Thursdays. Today is Thursday, Dec 3; the next regular occurrence is Thursday, Dec 10.
const thursdays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [4],
  start: d('2026-11-05'),
  end: { type: 'never' },
};
const today = d('2026-12-03');
const ctx = (day = '2026-12-03') => testCtx(`${day}T12:00:00Z`);

const due = () => active({ categoryId: 'recurring', recurrence: thursdays, dueDate: today });
const answers = (records: readonly CompletionRecord[]) =>
  records.map((r) => `${r.date} ${r.outcome}`);

function moveTo(card: Card, date: string, day: LocalDate = today) {
  return moveFromToday(card, 'recurring', { date: d(date) }, day, SETTINGS, ctx(day));
}

describe('moving a recurring card', () => {
  it('to before its next regular day remembers the skipped occurrence', () => {
    const { card, records } = moveTo(due(), '2026-12-05');
    expect(card).toMatchObject({ dueDate: '2026-12-05', movedFrom: today });
    expect(answers(records)).toEqual(['2026-12-03 skipped']);
  });

  it('to its next regular day or later leaves the skip standing', () => {
    expect(moveTo(due(), '2026-12-10').card.movedFrom).toBeNull();
    expect(moveTo(due(), '2026-12-12').card.movedFrom).toBeNull();
  });

  it('works with a folder too', () => {
    const { card } = moveFromToday(due(), 'recurring', { tabId: 'sat' }, today, SETTINGS, ctx());
    expect(card).toMatchObject({ dueDate: '2026-12-05', movedFrom: today });
  });

  it('again before the next regular day keeps the same skipped occurrence', () => {
    const first = moveTo(due(), '2026-12-05').card;
    const { card, records } = moveTo(first, '2026-12-08', d('2026-12-05'));
    expect(card).toMatchObject({ dueDate: '2026-12-08', movedFrom: today });
    expect(answers(records)).toEqual(['2026-12-03 skipped']);
  });

  it('again past the next regular day makes the skip stand', () => {
    const first = moveTo(due(), '2026-12-05').card;
    const { card, records } = moveTo(first, '2026-12-11', d('2026-12-05'));
    expect(card.movedFrom).toBeNull();
    expect(answers(records)).toEqual(['2026-12-03 skipped']);
  });

  it('keeps an occurrence when the schedule has no next one', () => {
    const last = { ...thursdays, end: { type: 'until' as const, date: today } };
    expect(movedFromFor({ ...due(), recurrence: last }, today, d('2026-12-20'))).toBe(today);
    expect(movedFromFor({ ...due(), recurrence: null }, today, d('2026-12-05'))).toBeNull();
  });
});

describe('answering the moved card', () => {
  const moved = () => moveTo(due(), '2026-12-05').card;

  it('done on the new day turns the skip into a completion on the original day', () => {
    const { card, records } = completeCard(
      moved(),
      'recurring',
      d('2026-12-05'),
      ctx('2026-12-05'),
    );
    expect(answers(records)).toEqual(['2026-12-03 completed']);
    expect(card).toMatchObject({ dueDate: '2026-12-10', movedFrom: null });
  });

  it('done early, before the new day, counts the same', () => {
    const { records } = completeCard(moved(), 'recurring', d('2026-12-04'), ctx('2026-12-04'));
    expect(answers(records)).toEqual(['2026-12-03 completed']);
  });

  it('skipped again on the new day stays one skip on the original day', () => {
    const { card, records } = skipCard(moved(), 'recurring', d('2026-12-05'), ctx('2026-12-05'));
    expect(answers(records)).toEqual(['2026-12-03 skipped']);
    expect(card.movedFrom).toBeNull();
  });

  it('done once the next regular day has come is just that day', () => {
    const late = { ...moved(), dueDate: d('2026-12-09') };
    const { records } = completeCard(late, 'recurring', d('2026-12-10'), ctx('2026-12-10'));
    expect(answers(records)).toEqual(['2026-12-09 completed']);
  });

  it('pendingMove ends on the next regular day', () => {
    expect(pendingMove(moved(), d('2026-12-09'))).toBe(today);
    expect(pendingMove(moved(), d('2026-12-10'))).toBeNull();
    expect(pendingMove(due(), today)).toBeNull();
  });

  it('shows one completed square on the original day', () => {
    const { card, records: skip } = moveTo(due(), '2026-12-05');
    const done = completeCard(card, 'recurring', d('2026-12-05'), ctx('2026-12-05')).records;
    // The store replaces the skip with the completion (one answer per card and day).
    const records = [...skip.filter((r) => r.date !== done[0]?.date), ...done];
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
      { date: today, state: 'completed' },
    ]);
  });
});

describe('the square of a temporary skip (D-132)', () => {
  const settings = {
    enabled: true,
    resetInterval: 'auto',
    completeColor: null,
    skipColor: null,
    display: 'ratio',
  } as const;
  const squareOn = (card: Card, records: readonly CompletionRecord[], day: string) => {
    const m = cardMetrics({ card, kind: 'recurring', records, settings, today: d(day) });
    if (m?.type !== 'grid') throw new Error('no grid');
    return { cell: m.cells.find((c) => c.date === today)?.state, skipped: m.skipped };
  };

  it('is striped (skipped for now) until the next regular day, and still counts as a skip', () => {
    const { card, records } = moveTo(due(), '2026-12-05');
    expect(squareOn(card, records, '2026-12-03')).toEqual({ cell: 'skippedForNow', skipped: 1 });
    expect(squareOn(card, records, '2026-12-09').cell).toBe('skippedForNow');
  });

  it('is a plain skip once the next regular day comes', () => {
    const { card, records } = moveTo(due(), '2026-12-05');
    expect(squareOn(card, records, '2026-12-10').cell).toBe('skipped');
  });

  it('is a plain skip when moved to its next regular day or later', () => {
    const { card, records } = moveTo(due(), '2026-12-12');
    expect(squareOn(card, records, '2026-12-03').cell).toBe('skipped');
  });

  it('is a plain skip once the card has moved on (rolled over, or filed elsewhere)', () => {
    const { card, records } = moveTo(due(), '2026-12-05');
    const filed = fileCard(card, { tabId: 'someday' }, today, SETTINGS, ctx());
    expect(squareOn(filed, records, '2026-12-04').cell).toBe('skipped');
  });
});

describe('a temporary skip becomes permanent', () => {
  const moved = () => moveTo(due(), '2026-12-05').card;

  it('when the new day passes unanswered (rollover)', () => {
    const card = moved();
    const result = rollover(
      {
        cards: [card],
        categories: CATEGORIES,
        records: [],
        lastOpened: d('2026-12-05'),
        today: d('2026-12-07'),
      },
      ctx('2026-12-07'),
    );
    expect(result.cards.find((c) => c.id === card.id)).toMatchObject({
      dueDate: '2026-12-10',
      movedFrom: null,
    });
  });

  it('when the card is filed somewhere else', () => {
    expect(fileCard(moved(), { tabId: 'someday' }, today, SETTINGS, ctx()).movedFrom).toBeNull();
  });

  it('when its schedule is edited', () => {
    const card = moved();
    const edited = { ...card, recurrence: { ...thursdays, byWeekday: [5 as const] } };
    const result = saveCardEdits(card, edited, 'recurring', today, SETTINGS, ctx());
    expect(result.ok && result.card.movedFrom).toBeNull();
  });

  it('but not when only the title is edited', () => {
    const card = moved();
    const result = saveCardEdits(
      card,
      { ...card, title: 'Water' },
      'recurring',
      today,
      SETTINGS,
      ctx(),
    );
    expect(result.ok && result.card.movedFrom).toBe(today);
  });
});

describe('moving from catch-up', () => {
  it('remembers the past occurrence when the new day comes before the next regular one', () => {
    // Today is Monday, Dec 7; last Thursday (Dec 3) was missed.
    const card = { ...due(), dueDate: d('2026-12-10') };
    const monday = d('2026-12-07');
    const { card: after, records } = catchUpMove(
      card,
      'recurring',
      today,
      { date: d('2026-12-08') },
      monday,
      SETTINGS,
      ctx('2026-12-07'),
    );
    expect(after).toMatchObject({ dueDate: '2026-12-08', movedFrom: today });
    expect(answers(records)).toEqual(['2026-12-03 skipped']);
    const done = completeCard(after, 'recurring', d('2026-12-08'), ctx('2026-12-08'));
    expect(answers(done.records)).toEqual(['2026-12-03 completed']);
  });

  it('leaves the skip standing past the next regular day', () => {
    const card = { ...due(), dueDate: d('2026-12-10') };
    const { card: after } = catchUpMove(
      card,
      'recurring',
      today,
      { date: d('2026-12-12') },
      d('2026-12-07'),
      SETTINGS,
      ctx('2026-12-07'),
    );
    expect(after.movedFrom).toBeNull();
  });
});
