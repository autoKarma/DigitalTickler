import { describe, expect, it } from 'vitest';
import { active, CATEGORIES, d, testCtx } from '../advance/testkit';
import type { Card } from '../model/card';
import { kindOf } from '../model/category';
import { createCompletion, type CompletionOutcome } from '../model/completion';
import type { MetricsSettings } from '../model/metrics';
import type { RecurrenceRule, Weekday } from '../model/recurrence';
import { cardMetrics, kindHasMetrics, type CardMetrics, type GridMetrics } from './cardMetrics';

const GLOBAL: MetricsSettings = {
  enabled: true,
  resetInterval: 'auto',
  completeColor: null,
  skipColor: null,
  display: 'ratio',
};

let t = 0;
function rec(card: Card, date: string, outcome: CompletionOutcome) {
  t += 1;
  const ctx = testCtx(`2026-12-04T12:00:${String(t % 60).padStart(2, '0')}Z`);
  return {
    ...createCompletion({ cardId: card.id, date: d(date), outcome }, ctx),
    id: `r${String(t)}`,
  };
}

function metrics(
  card: Card,
  today: string,
  records: ReturnType<typeof rec>[] = [],
  settings: MetricsSettings = GLOBAL,
  weekStartsOn: Weekday = 0,
): CardMetrics | null {
  return cardMetrics({
    card,
    kind: kindOf(card.categoryId, CATEGORIES),
    records,
    settings,
    today: d(today),
    weekStartsOn,
  });
}

function grid(...args: Parameters<typeof metrics>): GridMetrics {
  const m = metrics(...args);
  if (m?.type !== 'grid') throw new Error(`expected a grid, got ${JSON.stringify(m)}`);
  return m;
}

const states = (m: GridMetrics) => m.cells.map((c) => `${c.date.slice(5)} ${c.state}`);

const weekly = (days: Weekday[], start = '2026-12-01'): RecurrenceRule => ({
  freq: 'weekly',
  interval: 1,
  byWeekday: days,
  start: d(start),
  end: { type: 'never' },
});

describe('daily cards', () => {
  it('has a cell per day since filing, with today pending', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const m = grid(card, '2026-12-04', [
      rec(card, '2026-12-01', 'completed'),
      rec(card, '2026-12-02', 'skipped'),
    ]);
    expect(states(m)).toEqual(['12-01 completed', '12-02 skipped', '12-03 blank', '12-04 today']);
    expect(m).toMatchObject({ completed: 1, skipped: 1, tracked: 2, percent: 50 });
    expect(m.period).toEqual({ interval: 'month', start: d('2026-12-01'), end: d('2026-12-31') });
  });

  it('counts today once it is marked', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-04') });
    const m = grid(card, '2026-12-04', [rec(card, '2026-12-04', 'completed')]);
    expect(states(m)).toEqual(['12-04 completed']);
    expect(m).toMatchObject({ completed: 1, tracked: 1, percent: 100 });
  });

  it('starts over on the 1st of the month', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-11-20') });
    const m = grid(card, '2026-12-02', [
      rec(card, '2026-11-30', 'completed'),
      rec(card, '2026-12-01', 'skipped'),
    ]);
    expect(states(m)).toEqual(['12-01 skipped', '12-02 today']);
    expect(m).toMatchObject({ completed: 0, skipped: 1, tracked: 1, percent: 0 });
  });

  it('crosses a year boundary', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-30') });
    const m = grid(card, '2027-01-01', [rec(card, '2026-12-31', 'completed')]);
    expect(states(m)).toEqual(['01-01 today']);
  });

  it('runs the whole month on the last day', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2028-01-15') });
    expect(grid(card, '2028-02-29').cells).toHaveLength(29);
  });

  it('has no percentage before anything is marked', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-04') });
    expect(grid(card, '2026-12-04')).toMatchObject({ tracked: 0, percent: null });
  });

  it('rounds the percentage', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const m = grid(card, '2026-12-04', [
      rec(card, '2026-12-01', 'completed'),
      rec(card, '2026-12-02', 'completed'),
      rec(card, '2026-12-03', 'skipped'),
    ]);
    expect(m.percent).toBe(67);
  });

  it('shows blank records as blank and leaves them out of the counts (WL 8.8)', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const m = grid(card, '2026-12-02', [rec(card, '2026-12-01', 'blank')]);
    expect(states(m)).toEqual(['12-01 blank', '12-02 today']);
    expect(m.tracked).toBe(0);
  });

  it('uses the latest record when a day was answered twice', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-01') });
    const first = rec(card, '2026-12-01', 'skipped');
    const second = rec(card, '2026-12-01', 'completed');
    expect(states(grid(card, '2026-12-02', [second, first]))[0]).toBe('12-01 completed');
  });

  it('keeps records from before the card was last refiled', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-03') });
    const m = grid(card, '2026-12-03', [rec(card, '2026-12-01', 'completed')]);
    expect(states(m)).toEqual(['12-01 completed', '12-03 today']);
  });

  it("ignores other cards' records and future records", () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-04') });
    const other = active({ categoryId: 'daily' });
    const m = grid(card, '2026-12-04', [
      rec(other, '2026-12-04', 'completed'),
      rec(card, '2026-12-05', 'completed'),
    ]);
    expect(states(m)).toEqual(['12-04 today']);
  });

  it('has only recorded days when the card was never filed', () => {
    const card = active({ categoryId: 'daily', filedOn: null });
    expect(grid(card, '2026-12-04').cells).toEqual([]);
  });

  it('has no pending cell for an archived card', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-03'), status: 'archived' });
    expect(states(grid(card, '2026-12-04'))).toEqual(['12-03 blank']);
  });

  it('follows a yearly setting', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-11-30') });
    const m = grid(card, '2026-12-01', [rec(card, '2026-11-30', 'completed')], {
      ...GLOBAL,
      resetInterval: 'year',
    });
    expect(states(m)).toEqual(['11-30 completed', '12-01 today']);
    expect(m.period.interval).toBe('year');
  });

  it("follows the card's own override", () => {
    const card = active({
      categoryId: 'daily',
      filedOn: d('2026-11-30'),
      metrics: { resetInterval: 'manual' },
    });
    expect(grid(card, '2027-02-01').cells).toHaveLength(64);
  });
});

describe('recurring cards', () => {
  it('has a cell per occurrence', () => {
    // Mon/Wed/Fri: Dec 2026 starts on a Tuesday.
    const card = active({ categoryId: 'recurring', recurrence: weekly([1, 3, 5]) });
    const m = grid(card, '2026-12-09', [
      rec(card, '2026-12-02', 'completed'),
      rec(card, '2026-12-04', 'skipped'),
    ]);
    expect(states(m)).toEqual(['12-02 completed', '12-04 skipped', '12-07 blank', '12-09 today']);
    expect(m.period.interval).toBe('month');
  });

  it('has no today cell on a day it is not due', () => {
    const card = active({ categoryId: 'recurring', recurrence: weekly([1]) });
    expect(states(grid(card, '2026-12-08'))).toEqual(['12-07 blank']);
  });

  it('starts at the day it was filed, or the rule start', () => {
    const card = active({
      categoryId: 'recurring',
      recurrence: weekly([1], '2026-11-01'),
      filedOn: d('2026-12-05'),
    });
    expect(states(grid(card, '2026-12-14'))).toEqual(['12-07 blank', '12-14 today']);
    const later = active({ categoryId: 'recurring', recurrence: weekly([1], '2026-12-10') });
    expect(states(grid(later, '2026-12-14'))).toEqual(['12-14 today']);
  });

  it('shows an occurrence moved past the next one: skipped on its day, done on the new day', () => {
    // Moved before the next one and done, the skip is replaced instead (D-091).
    const card = active({ categoryId: 'recurring', recurrence: weekly([1]) });
    const m = grid(card, '2026-12-16', [
      rec(card, '2026-12-07', 'skipped'),
      rec(card, '2026-12-15', 'completed'),
    ]);
    expect(states(m)).toEqual(['12-07 skipped', '12-14 blank', '12-15 completed']);
    expect(m).toMatchObject({ completed: 1, skipped: 1, percent: 50 });
  });

  it('resets weekly cards yearly', () => {
    const card = active({ categoryId: 'recurring', recurrence: weekly([1], '2026-11-01') });
    const m = grid(card, '2026-12-07');
    expect(m.period).toEqual({ interval: 'year', start: d('2026-01-01'), end: d('2026-12-31') });
    expect(m.cells.map((c) => c.date)).toEqual([
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
      '2026-12-07',
    ]);
  });

  it('runs from the last manual reset for rare cards', () => {
    const card = active({
      categoryId: 'recurring',
      recurrence: {
        freq: 'monthly',
        interval: 3,
        monthly: { by: 'dayOfMonth', day: 1 },
        start: d('2025-01-01'),
        end: { type: 'never' },
      },
    });
    const all = grid(card, '2026-12-04');
    expect(all.period).toEqual({ interval: 'manual', start: null, end: null });
    expect(all.cells).toHaveLength(8);
    const reset = { ...card, metricsResetOn: d('2026-05-01') };
    expect(grid(reset, '2026-12-04').cells.map((c) => c.date)).toEqual([
      '2026-07-01',
      '2026-10-01',
    ]);
  });

  it('stops at the end of the rule', () => {
    const card = active({
      categoryId: 'recurring',
      recurrence: { ...weekly([1]), end: { type: 'until', date: d('2026-12-08') } },
    });
    expect(grid(card, '2026-12-21').cells.map((c) => c.date)).toEqual(['2026-12-07']);
  });

  it('has no cells without a rule', () => {
    const card = active({ categoryId: 'recurring', recurrence: null });
    expect(grid(card, '2026-12-04').cells).toEqual([]);
  });
});

describe('one-time cards', () => {
  it('counts skips only', () => {
    const card = active({ categoryId: 'oneTime' });
    expect(
      metrics(card, '2026-12-04', [
        rec(card, '2026-12-01', 'skipped'),
        rec(card, '2026-12-02', 'skipped'),
        rec(card, '2026-12-03', 'completed'),
      ]),
    ).toEqual({ type: 'skips', skipped: 2 });
  });

  it('counts skips since a manual reset', () => {
    const card = active({ categoryId: 'oneTime', metricsResetOn: d('2026-12-02') });
    expect(
      metrics(card, '2026-12-04', [
        rec(card, '2026-12-01', 'skipped'),
        rec(card, '2026-12-02', 'skipped'),
      ]),
    ).toEqual({ type: 'skips', skipped: 1 });
  });
});

describe('no metrics', () => {
  it.each(['idea', 'project'] as const)('for %s cards', (categoryId) => {
    expect(metrics(active({ categoryId }), '2026-12-04')).toBeNull();
  });

  it('for an unknown category', () => {
    const card = active({ categoryId: 'daily' });
    expect(
      cardMetrics({ card, kind: undefined, records: [], settings: GLOBAL, today: d('2026-12-04') }),
    ).toBeNull();
  });

  it('for drafts', () => {
    expect(metrics(active({ categoryId: 'daily', status: 'draft' }), '2026-12-04')).toBeNull();
  });

  it('when turned off globally or on the card', () => {
    const card = active({ categoryId: 'daily', filedOn: d('2026-12-04') });
    expect(metrics(card, '2026-12-04', [], { ...GLOBAL, enabled: false })).toBeNull();
    expect(metrics({ ...card, metrics: { enabled: false } }, '2026-12-04')).toBeNull();
    const back = { ...card, metrics: { enabled: true } };
    expect(metrics(back, '2026-12-04', [], { ...GLOBAL, enabled: false })).not.toBeNull();
  });
});

describe('kindHasMetrics', () => {
  it('is true for daily, recurring and one-time cards only', () => {
    expect(kindHasMetrics('daily')).toBe(true);
    expect(kindHasMetrics('recurring')).toBe(true);
    expect(kindHasMetrics('oneTime')).toBe(true);
    expect(kindHasMetrics('idea')).toBe(false);
    expect(kindHasMetrics('project')).toBe(false);
  });
});

describe('Weekly and Monthly cards with no set day (D-175)', () => {
  const weeklyCard = (filedOn: string) =>
    active({ categoryId: 'recurring', tabId: 'weekly', recurrence: null, filedOn: d(filedOn) });
  const monthlyCard = (filedOn: string) =>
    active({ categoryId: 'recurring', tabId: 'monthly', recurrence: null, filedOn: d(filedOn) });

  it('counts weeks done: one square a week, done beating a skip, this week open', () => {
    // Thursday Dec 17; weeks start on Sunday: Nov 29, Dec 6, Dec 13.
    const card = weeklyCard('2026-12-01');
    const m = grid(card, '2026-12-17', [
      rec(card, '2026-12-02', 'skipped'),
      rec(card, '2026-12-04', 'completed'),
      rec(card, '2026-12-08', 'skipped'),
    ]);
    expect(states(m)).toEqual(['11-29 completed', '12-06 skipped', '12-13 today']);
    expect(m).toMatchObject({ completed: 1, skipped: 1, tracked: 2, percent: 50 });
    expect(m.period).toMatchObject({ interval: 'year', start: '2026-01-01' });
  });

  it('starts the week on the day set in Settings', () => {
    const card = weeklyCard('2026-12-01');
    const m = grid(card, '2026-12-17', [rec(card, '2026-12-14', 'completed')], GLOBAL, 1);
    expect(states(m)).toEqual(['11-30 blank', '12-07 blank', '12-14 completed']);
  });

  it('counts months done, across the new year', () => {
    const card = monthlyCard('2026-11-15');
    const m = grid(card, '2026-12-31', [rec(card, '2026-11-30', 'completed')]);
    expect(states(m)).toEqual(['11-01 completed', '12-01 today']);
    expect(grid(card, '2027-02-03', [rec(card, '2027-01-20', 'completed')]).cells).toEqual([
      { date: '2027-01-01', state: 'completed' },
      { date: '2027-02-01', state: 'today' },
    ]);
  });

  it('leaves out a week paused all through', () => {
    const card = {
      ...weeklyCard('2026-12-01'),
      pauses: [{ from: d('2026-12-06'), until: d('2026-12-13') }],
    };
    expect(states(grid(card, '2026-12-17'))).toEqual(['11-29 blank', '12-13 today']);
  });

  it('a card with a set day keeps counting its days', () => {
    const card = active({
      categoryId: 'recurring',
      tabId: 'weekly',
      recurrence: weekly([1]),
      filedOn: d('2026-12-01'),
    });
    expect(states(grid(card, '2026-12-15'))).toEqual(['12-07 blank', '12-14 blank']);
  });
});
