import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import { createCompletion } from '../model/completion';
import type { RecurrenceRule } from '../model/recurrence';
import { completeCard, skipCard } from './actions';
import {
  emptyTable,
  moveFromToday,
  tableAfterComplete,
  tableAfterSkip,
  todayCards,
  type FinishedCard,
} from './today';
import { putBackCard, tableAfterPutBack, tableAfterUndoPutBack } from './putBack';
import { active, CATEGORIES, d, SETTINGS, testCtx } from './testkit';

// Thursday, Dec 3 2026.
const THURSDAYS: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [4],
  start: d('2026-11-26'),
  end: { type: 'never' },
};
const today = d('2026-12-03');
const ctx = testCtx('2026-12-03T15:00:00Z');
const later = { clock: fixedClock('2026-12-03T18:00:00Z') };
const onTable = (cards: Parameters<typeof todayCards>[0]['cards'], records = [] as never[]) =>
  todayCards({ cards, categories: CATEGORIES, records, today, settings: SETTINGS }).map(
    (c) => c.id,
  );

describe('putBackCard', () => {
  it('re-opens a completed one-time card where it was, keeping later edits', () => {
    const before = active({
      categoryId: 'oneTime',
      dueDate: d('2026-12-01'),
      filedOn: d('2026-11-30'),
    });
    const done = completeCard(before, 'oneTime', today, ctx).card;
    expect(onTable([done])).toEqual([]);
    const edited = { ...done, title: 'Renamed' };
    const back = putBackCard(edited, before, later);
    expect(back).toMatchObject({
      status: 'active',
      doneAt: null,
      dueDate: d('2026-12-01'),
      filedOn: d('2026-11-30'),
      title: 'Renamed',
      updatedAt: '2026-12-03T18:00:00.000Z',
    });
    expect(onTable([back])).toEqual([back.id]);
  });

  it('brings a skipped one-time card back from the folder it was filed in', () => {
    const before = active({ categoryId: 'oneTime', dueDate: today });
    const moved = moveFromToday(before, 'oneTime', { tabId: 'nextWeek' }, today, SETTINGS, ctx);
    expect(moved.card).toMatchObject({ tabId: 'nextWeek', dueDate: null });
    const back = putBackCard(moved.card, before, later);
    expect(back).toMatchObject({ tabId: null, dueDate: today, needsReschedule: false });
    expect(onTable([back])).toEqual([back.id]);
  });

  it('gives a recurring card its occurrence back, done, skipped or moved', () => {
    const before = active({
      categoryId: 'recurring',
      recurrence: THURSDAYS,
      dueDate: today,
    });
    const done = completeCard(before, 'recurring', today, ctx).card;
    expect(done.dueDate).toBe(d('2026-12-10'));
    expect(putBackCard(done, before, later).dueDate).toBe(today);
    const skipped = skipCard(before, 'recurring', today, ctx).card;
    expect(putBackCard(skipped, before, later).dueDate).toBe(today);
    const moved = moveFromToday(
      before,
      'recurring',
      { date: d('2026-12-05') },
      today,
      SETTINGS,
      ctx,
    );
    expect(moved.card.movedFrom).toBe(today);
    const back = putBackCard(moved.card, before, later);
    expect(back).toMatchObject({ dueDate: today, movedFrom: null });
    expect(onTable([back])).toEqual([back.id]);
  });

  it('puts back where the card was, also a moved recurring card that was moved again', () => {
    const before = {
      ...active({
        categoryId: 'recurring',
        recurrence: THURSDAYS,
        dueDate: today,
      }),
      movedFrom: d('2026-12-01'),
    };
    const done = completeCard(before, 'recurring', today, ctx).card;
    expect(putBackCard(done, before, later)).toMatchObject({
      dueDate: today,
      movedFrom: d('2026-12-01'),
    });
  });

  it('puts an idea back behind the tab it was moved from', () => {
    const before = active({ categoryId: 'idea', dueDate: today });
    const moved = moveFromToday(before, 'idea', { tabId: 'someday' }, today, SETTINGS, ctx);
    expect(putBackCard(moved.card, before, later)).toMatchObject({ tabId: null, dueDate: today });
  });
});

describe('the table after putting a card back', () => {
  const finished = (id: string): FinishedCard => ({
    before: active({ categoryId: 'daily' }),
    added: [
      createCompletion({ cardId: id, date: today, outcome: 'completed', routineId: null }, ctx),
    ],
    replaced: [],
  });

  it('takes a completed card off the pile and out of its gap', () => {
    const table = tableAfterComplete(
      tableAfterComplete(emptyTable(today), 'a', true, finished('a')),
      'b',
      true,
      finished('b'),
    );
    const back = tableAfterPutBack(table, 'a');
    expect(back).toEqual({
      date: today,
      gaps: ['b'],
      done: ['b'],
      skipped: [],
      finished: { b: table.finished.b },
      placed: {},
    });
  });

  it('takes a skipped card off the skipped pile', () => {
    const table = tableAfterSkip(
      tableAfterSkip(emptyTable(today), 'a', finished('a')),
      'b',
      finished('b'),
    );
    expect(tableAfterPutBack(table, 'b')).toEqual({
      date: today,
      gaps: [],
      done: [],
      skipped: ['a'],
      finished: { a: table.finished.a },
      placed: {},
    });
  });

  it('Undo puts it back in the same place on its pile', () => {
    let table = emptyTable(today);
    for (const id of ['a', 'b', 'c'])
      table = tableAfterComplete(table, id, id !== 'c', finished(id));
    table = tableAfterSkip(table, 's', finished('s'));
    for (const id of ['a', 'b', 'c', 's']) {
      const after = tableAfterPutBack(table, id);
      // Something else happens in between.
      const busy = tableAfterSkip(after, 'z', finished('z'));
      const undone = tableAfterUndoPutBack(busy, table, id);
      expect(undone.done).toEqual(table.done);
      expect(undone.gaps).toEqual(table.gaps);
      expect(undone.skipped).toEqual([...table.skipped, 'z']);
      expect(undone.finished[id]).toBe(table.finished[id]);
    }
  });

  it('Undo leaves the table alone for a card that was not on it', () => {
    const table = tableAfterSkip(emptyTable(today), 'a', finished('a'));
    expect(tableAfterUndoPutBack(table, emptyTable(today), 'x')).toEqual(table);
  });
});
