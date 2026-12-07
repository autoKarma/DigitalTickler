import { describe, expect, it } from 'vitest';
import type { RecurrenceRule } from '../model/recurrence';
import { active, BROAD, CLASSIC, d, SETTINGS, testCtx } from './testkit';
import { modeSwitch, modeSwitchTarget } from './modeSwitch';

// Thursday 3 December 2026; weeks start on Sunday (Nov 29 – Dec 5).
const today = d('2026-12-03');
const ctx = testCtx('2026-12-03T12:00:00Z');
const target = (tabId: string, from = SETTINGS, to = CLASSIC.mode) =>
  modeSwitchTarget(tabId, to, today, from);

const mondays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [1],
  start: d('2026-11-30'),
  end: { type: 'never' },
};

describe('where an undated card goes when the layout changes (D-176)', () => {
  it('Days + Seasons → Classic keeps the timing', () => {
    expect(target('nextWeek')).toEqual({ date: '2026-12-10' });
    expect(target('thisMonth')).toEqual({ date: '2026-12-31' });
    expect(target('nextMonth')).toEqual({ tabId: 'jan' });
    // Winter is under way: its next month to start is January.
    expect(target('winter')).toEqual({ tabId: 'jan' });
    expect(target('spring')).toEqual({ tabId: 'mar' });
    expect(target('fall')).toEqual({ tabId: 'sep' });
    expect(target('jun')).toBeNull();
    expect(target('someday')).toBeNull();
    expect(target('archive')).toBeNull();
  });

  it('Days + Seasons or Classic → Daily / Weekly / Monthly', () => {
    expect(target('nextWeek', SETTINGS, 'broad')).toEqual({ tabId: 'weekly' });
    expect(target('thisMonth', SETTINGS, 'broad')).toEqual({ tabId: 'monthly' });
    expect(target('nextMonth', SETTINGS, 'broad')).toEqual({ tabId: 'monthly' });
    expect(target('summer', SETTINGS, 'broad')).toEqual({ date: '2027-06-01' });
    expect(target('winter', SETTINGS, 'broad')).toEqual({ date: '2027-01-01' });
    expect(target('mar', CLASSIC, 'broad')).toEqual({ date: '2027-03-01' });
    // This month's own tab means next year's.
    expect(target('dec', CLASSIC, 'broad')).toEqual({ date: '2027-12-01' });
    expect(target('someday', CLASSIC, 'broad')).toBeNull();
  });

  it('Daily / Weekly / Monthly → the others', () => {
    expect(target('weekly', BROAD, 'daysSeasons')).toEqual({ tabId: 'nextWeek' });
    expect(target('monthly', BROAD, 'daysSeasons')).toEqual({ tabId: 'thisMonth' });
    expect(target('weekly', BROAD, 'classic')).toEqual({ date: '2026-12-10' });
    expect(target('monthly', BROAD, 'classic')).toEqual({ date: '2026-12-31' });
  });

  it('Classic → Days + Seasons keeps month tabs (shown behind their season when off)', () => {
    expect(target('jan', CLASSIC, 'daysSeasons')).toBeNull();
    expect(target('someday', CLASSIC, 'daysSeasons')).toBeNull();
  });
});

describe('modeSwitch (D-176)', () => {
  const run = (
    cards: Parameters<typeof modeSwitch>[0]['cards'],
    from = SETTINGS,
    to = CLASSIC.mode,
  ) => modeSwitch({ cards, from, to, today }, ctx);

  it('moves undated cards, keeps dated ones, and groups the moves by where they go', () => {
    const cards = [
      active({ categoryId: 'oneTime', tabId: 'nextWeek', title: 'A' }),
      active({ categoryId: 'oneTime', tabId: 'nextWeek', title: 'B' }),
      active({ categoryId: 'idea', tabId: 'winter', title: 'C' }),
      active({ categoryId: 'oneTime', dueDate: d('2026-12-08'), title: 'Dated' }),
      active({ categoryId: 'idea', tabId: 'someday', title: 'Someday' }),
      active({ categoryId: 'daily', title: 'Daily' }),
    ];
    const plan = run(cards);
    expect(plan.moves.map((m) => m.after.title)).toEqual(['A', 'B', 'C']);
    expect(plan.moves[0]?.after).toMatchObject({ tabId: null, dueDate: '2026-12-10' });
    expect(plan.moves[2]?.after).toMatchObject({ tabId: 'jan', dueDate: null });
    expect(plan.moves[0]?.after.updatedAt).toBe('2026-12-03T12:00:00.000Z');
    expect(plan.stay).toBe(3);
    expect(plan.groups).toEqual([
      {
        from: 'nextWeek',
        to: { date: '2026-12-10' },
        cards: [plan.moves[0]?.after, plan.moves[1]?.after],
      },
      { from: 'winter', to: { tabId: 'jan' }, cards: [plan.moves[2]?.after] },
    ]);
  });

  it('leaves done, archived and draft cards alone', () => {
    const plan = run([
      active({ categoryId: 'oneTime', tabId: 'nextWeek', status: 'done' }),
      active({ categoryId: 'oneTime', tabId: 'archive', status: 'archived' }),
      active({ categoryId: 'oneTime', tabId: 'nextWeek', status: 'draft' }),
    ]);
    expect(plan.moves).toEqual([]);
    expect(plan.stay).toBe(0);
  });

  it('gives a Weekly card with no set day the last day of the week, a Monthly one the last of the month', () => {
    const weekly = active({ categoryId: 'recurring', tabId: 'weekly', recurrence: null });
    const monthly = active({ categoryId: 'recurring', tabId: 'monthly', recurrence: null });
    const plan = run([weekly, monthly], BROAD, 'daysSeasons');
    expect(plan.moves[0]?.after).toMatchObject({
      tabId: null,
      dueDate: '2026-12-05',
      recurrence: { freq: 'weekly', interval: 1, byWeekday: [6], start: '2026-12-05' },
    });
    expect(plan.moves[1]?.after).toMatchObject({
      tabId: null,
      dueDate: '2026-12-31',
      recurrence: { freq: 'monthly', monthly: { by: 'dayOfMonth', day: 31 }, start: '2026-12-31' },
    });
    expect(plan.groups.map((g) => [g.from, g.to])).toEqual([
      ['weekly', { repeats: plan.moves[0]?.after.recurrence }],
      ['monthly', { repeats: plan.moves[1]?.after.recurrence }],
    ]);
  });

  it('uses the week start from Settings', () => {
    const weekly = active({ categoryId: 'recurring', tabId: 'weekly', recurrence: null });
    const plan = run([weekly], { ...BROAD, weekStartsOn: 1 }, 'classic');
    // Monday starts: Nov 30 – Sun Dec 6.
    expect(plan.moves[0]?.after).toMatchObject({
      dueDate: '2026-12-06',
      recurrence: { byWeekday: [0] },
    });
  });

  it('keeps a pulled Weekly card on Today', () => {
    const weekly = active({
      categoryId: 'recurring',
      tabId: 'weekly',
      recurrence: null,
      dueDate: today,
    });
    expect(run([weekly], BROAD, 'classic').moves[0]?.after.dueDate).toBe('2026-12-03');
  });

  it('a Weekly card with a set day keeps it and its date, and leaves the tab', () => {
    const card = active({
      categoryId: 'recurring',
      tabId: 'weekly',
      recurrence: mondays,
      dueDate: d('2026-12-07'),
    });
    const plan = run([card], BROAD, 'daysSeasons');
    expect(plan.moves[0]?.after).toMatchObject({
      tabId: null,
      dueDate: '2026-12-07',
      recurrence: mondays,
    });
    expect(plan.groups[0]?.to).toEqual({ date: '2026-12-07' });
  });

  it('nothing moves when the layout stays the same', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'nextWeek' });
    expect(run([card], SETTINGS, 'daysSeasons')).toEqual({ moves: [], groups: [], stay: 1 });
  });

  it('switching back puts the timing back', () => {
    const card = active({ categoryId: 'oneTime', tabId: 'nextWeek' });
    const there = run([card], SETTINGS, 'broad').moves[0]?.after;
    expect(there).toMatchObject({ tabId: 'weekly' });
    if (!there) throw new Error('no move');
    expect(run([there], BROAD, 'daysSeasons').moves[0]?.after).toMatchObject({ tabId: 'nextWeek' });
  });
});
