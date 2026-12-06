import { describe, expect, it } from 'vitest';
import type { RecurrenceRule } from '../model/recurrence';
import { completeCard, fileCard, skipCard } from './actions';
import { active, d, SETTINGS, testCtx } from './testkit';

const mondays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [1],
  start: d('2026-11-30'),
  end: { type: 'never' },
};
const today = d('2026-12-07'); // Monday

describe('completeCard', () => {
  it('daily: records the day; the card stays as it is', () => {
    const card = active({ categoryId: 'daily', routineId: 'r1' });
    const { card: after, records } = completeCard(card, 'daily', today, testCtx());
    expect(after).toBe(card);
    expect(records).toMatchObject([
      { cardId: card.id, date: '2026-12-07', outcome: 'completed', routineId: 'r1' },
    ]);
  });

  it('one-time: done, with the time, and no longer waiting for a reschedule', () => {
    const card = active({ categoryId: 'oneTime', needsReschedule: true });
    const { card: after, records } = completeCard(
      card,
      'oneTime',
      today,
      testCtx('2026-12-07T15:00:00Z'),
    );
    expect(after).toMatchObject({
      status: 'done',
      doneAt: '2026-12-07T15:00:00.000Z',
      needsReschedule: false,
    });
    expect(records[0]?.outcome).toBe('completed');
  });

  it('recurring: records the occurrence and moves to the next one', () => {
    const card = active({ categoryId: 'recurring', recurrence: mondays, dueDate: today });
    const { card: after, records } = completeCard(card, 'recurring', today, testCtx());
    expect(records).toMatchObject([{ date: '2026-12-07', outcome: 'completed' }]);
    expect(after.dueDate).toBe('2026-12-14');
  });

  it('recurring done early: the record is for that occurrence, then the one after', () => {
    const card = active({ categoryId: 'recurring', recurrence: mondays, dueDate: d('2026-12-14') });
    const { card: after, records } = completeCard(card, 'recurring', today, testCtx());
    expect(records[0]?.date).toBe('2026-12-14');
    expect(after.dueDate).toBe('2026-12-21');
  });

  it('recurring with an ended schedule becomes done', () => {
    const rule: RecurrenceRule = { ...mondays, end: { type: 'until', date: d('2026-12-10') } };
    const card = active({ categoryId: 'recurring', recurrence: rule, dueDate: today });
    expect(completeCard(card, 'recurring', today, testCtx()).card.status).toBe('done');
  });

  it('recurring without a recurrence is an error', () => {
    expect(() =>
      completeCard(active({ categoryId: 'recurring' }), 'recurring', today, testCtx()),
    ).toThrow();
  });
});

describe('skipCard (WL 8.7)', () => {
  it('daily: records a skip; it comes back tomorrow by itself', () => {
    const card = active({ categoryId: 'daily' });
    const { card: after, records } = skipCard(card, 'daily', today, testCtx());
    expect(after).toBe(card);
    expect(records).toMatchObject([{ outcome: 'skipped', date: '2026-12-07' }]);
  });

  it('recurring: records a skip and moves to the next occurrence', () => {
    const card = active({ categoryId: 'recurring', recurrence: mondays, dueDate: today });
    const { card: after, records } = skipCard(card, 'recurring', today, testCtx());
    expect(records[0]?.outcome).toBe('skipped');
    expect(after.dueDate).toBe('2026-12-14');
  });

  it('one-time: records a skip and waits on Today for a new tab or date', () => {
    const card = active({ categoryId: 'oneTime', dueDate: today });
    const { card: after, records } = skipCard(card, 'oneTime', today, testCtx());
    expect(records[0]?.outcome).toBe('skipped');
    expect(after).toMatchObject({ needsReschedule: true, status: 'active', dueDate: '2026-12-07' });
  });

  it('ideas and projects cannot be skipped', () => {
    expect(() => skipCard(active({ categoryId: 'idea' }), 'idea', today, testCtx())).toThrow(
      /cannot be skipped/,
    );
    expect(() =>
      skipCard(active({ categoryId: 'project' }), 'project', today, testCtx()),
    ).toThrow();
  });
});

describe('fileCard', () => {
  const wed = d('2026-12-02');

  it('a day tab means its date in the coming week', () => {
    const card = active({ categoryId: 'oneTime', status: 'draft' });
    expect(fileCard(card, { tabId: 'mon' }, wed, SETTINGS, testCtx())).toMatchObject({
      status: 'active',
      dueDate: '2026-12-07',
      tabId: null,
      filedOn: '2026-12-02',
    });
  });

  describe('in Classic (D-172)', () => {
    const CLASSIC = { ...SETTINGS, mode: 'classic' as const };
    const card = active({ categoryId: 'oneTime', status: 'draft' });
    const file = (tabId: string, on = wed) => fileCard(card, { tabId }, on, CLASSIC, testCtx());

    it('a day tab means the next date with that day of the month', () => {
      expect(file('d2')).toMatchObject({ dueDate: '2026-12-02', tabId: null, status: 'active' });
      expect(file('d25')).toMatchObject({ dueDate: '2026-12-25', tabId: null });
      expect(file('d1')).toMatchObject({ dueDate: '2027-01-01', tabId: null });
    });

    it('an empty day tab means the next month that has the day', () => {
      expect(file('d31', d('2026-04-14'))).toMatchObject({ dueDate: '2026-05-31' });
      expect(file('d30', d('2027-01-31'))).toMatchObject({ dueDate: '2027-03-30' });
      expect(file('d29', d('2028-02-10'))).toMatchObject({ dueDate: '2028-02-29' });
    });

    it('month tabs are buckets with no date', () => {
      expect(file('mar')).toMatchObject({ tabId: 'mar', dueDate: null });
    });

    it('the Days + Seasons mode keeps d-ids as plain buckets', () => {
      expect(fileCard(card, { tabId: 'd3' }, wed, SETTINGS, testCtx())).toMatchObject({
        tabId: 'd3',
        dueDate: null,
      });
    });
  });

  it('other tabs are buckets with no date', () => {
    const card = active({ categoryId: 'oneTime', dueDate: d('2026-12-05') });
    expect(fileCard(card, { tabId: 'nextWeek' }, wed, SETTINGS, testCtx())).toMatchObject({
      tabId: 'nextWeek',
      dueDate: null,
    });
  });

  it('a date sets the due date', () => {
    expect(
      fileCard(
        active({ categoryId: 'oneTime', tabId: 'someday' }),
        { date: d('2027-04-10') },
        wed,
        SETTINGS,
        testCtx(),
      ),
    ).toMatchObject({
      dueDate: '2027-04-10',
      tabId: null,
    });
  });

  it('rescheduling clears the waiting flag and the review mark', () => {
    const card = active({
      categoryId: 'oneTime',
      needsReschedule: true,
      reviewKeptOn: d('2026-11-29'),
    });
    expect(fileCard(card, { tabId: 'thisMonth' }, wed, SETTINGS, testCtx())).toMatchObject({
      needsReschedule: false,
      reviewKeptOn: null,
    });
  });

  it('the Archive tab archives the card, and filing it again brings it back', () => {
    const archived = fileCard(
      active({ categoryId: 'project' }),
      { tabId: 'archive' },
      wed,
      SETTINGS,
      testCtx(),
    );
    expect(archived).toMatchObject({ status: 'archived', tabId: 'archive' });
    expect(fileCard(archived, { tabId: 'someday' }, wed, SETTINGS, testCtx()).status).toBe(
      'active',
    );
  });

  it('keeps a done card done', () => {
    const done = active({
      categoryId: 'oneTime',
      status: 'done',
      doneAt: '2026-12-01T00:00:00.000Z',
    });
    expect(fileCard(done, { tabId: 'someday' }, wed, SETTINGS, testCtx()).status).toBe('done');
  });
});
