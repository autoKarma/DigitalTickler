import { describe, expect, it } from 'vitest';
import { d } from '../advance/testkit';
import type { LocalDate } from '../model/localDate';
import type { CardMetrics, GridMetrics, MetricsCellState } from './cardMetrics';
import { routineMetrics } from './routineMetrics';

const PERIOD = { interval: 'month', start: d('2026-12-01'), end: d('2026-12-31') } as const;

/** An item's grid from a list of [date, state] pairs. */
function grid(...cells: [string, MetricsCellState][]): GridMetrics {
  const completed = cells.filter(([, s]) => s === 'completed').length;
  const skipped = cells.filter(([, s]) => s === 'skipped').length;
  const tracked = completed + skipped;
  return {
    type: 'grid',
    period: PERIOD,
    cells: cells.map(([date, state]) => ({ date: d(date), state })),
    completed,
    skipped,
    tracked,
    percent: tracked === 0 ? null : Math.round((completed * 100) / tracked),
  };
}

const TODAY = d('2026-12-04');
const day = (m: ReturnType<typeof routineMetrics>, date: string) =>
  m?.cells.find((c) => c.date === (date as LocalDate));

describe('routineMetrics', () => {
  it('is null when no item keeps a grid (metrics off, or not loaded yet)', () => {
    expect(routineMetrics([], TODAY)).toBeNull();
    expect(routineMetrics([null, null], TODAY)).toBeNull();
    const skips: CardMetrics = { type: 'skips', skipped: 2 };
    expect(routineMetrics([skips], TODAY)).toBeNull();
  });

  it('shades each day by the share of its items done', () => {
    const a = grid(
      ['2026-12-01', 'completed'],
      ['2026-12-02', 'completed'],
      ['2026-12-03', 'skipped'],
    );
    const b = grid(
      ['2026-12-01', 'completed'],
      ['2026-12-02', 'skipped'],
      ['2026-12-03', 'skipped'],
    );
    const m = routineMetrics([a, b], TODAY);
    expect(m?.cells.map((c) => [c.date, c.state, c.fraction])).toEqual([
      ['2026-12-01', 'shaded', 1],
      ['2026-12-02', 'shaded', 0.5],
      ['2026-12-03', 'shaded', 0],
    ]);
    expect(day(m, '2026-12-02')).toMatchObject({ completed: 1, skipped: 1, due: 2, open: false });
  });

  it('counts every item’s records in the totals: completed over tracked', () => {
    const a = grid(
      ['2026-12-01', 'completed'],
      ['2026-12-02', 'completed'],
      ['2026-12-03', 'skipped'],
    );
    const b = grid(['2026-12-01', 'completed'], ['2026-12-02', 'skipped'], ['2026-12-03', 'blank']);
    expect(routineMetrics([a, b], TODAY)).toMatchObject({
      type: 'grid',
      completed: 3,
      skipped: 2,
      tracked: 5,
      percent: 60,
    });
  });

  it('leaves out blank items on a past day, as metrics do (D-088)', () => {
    const a = grid(['2026-12-02', 'completed']);
    const b = grid(['2026-12-02', 'blank']);
    expect(day(routineMetrics([a, b], TODAY), '2026-12-02')).toMatchObject({
      state: 'shaded',
      fraction: 1,
      due: 2,
    });
  });

  it('a day where nothing was marked stays blank', () => {
    const a = grid(['2026-12-02', 'blank'], ['2026-12-03', 'completed']);
    const b = grid(['2026-12-02', 'blank'], ['2026-12-03', 'completed']);
    expect(day(routineMetrics([a, b], TODAY), '2026-12-02')).toMatchObject({
      state: 'blank',
      fraction: null,
    });
  });

  it('today is pending until something is marked, then fills in as items are done', () => {
    const pending = routineMetrics(
      [grid(['2026-12-04', 'today']), grid(['2026-12-04', 'today'])],
      TODAY,
    );
    expect(day(pending, '2026-12-04')).toMatchObject({
      state: 'today',
      fraction: null,
      open: true,
    });

    // One of four done, one skipped, two to go: a quarter shaded, still open.
    const part = routineMetrics(
      [
        grid(['2026-12-04', 'completed']),
        grid(['2026-12-04', 'skipped']),
        grid(['2026-12-04', 'today']),
        grid(['2026-12-04', 'today']),
      ],
      TODAY,
    );
    expect(day(part, '2026-12-04')).toMatchObject({ state: 'shaded', fraction: 0.25, open: true });
    expect(part).toMatchObject({ completed: 1, skipped: 1, tracked: 2 });

    // Everything answered: closed, the same share as any other day.
    const all = routineMetrics(
      [grid(['2026-12-04', 'completed']), grid(['2026-12-04', 'skipped'])],
      TODAY,
    );
    expect(day(all, '2026-12-04')).toMatchObject({ state: 'shaded', fraction: 0.5, open: false });
  });

  it('takes days from every item, oldest first, and skips items without a grid', () => {
    const older = grid(['2026-11-28', 'completed'], ['2026-12-03', 'completed']);
    const newer = grid(['2026-12-03', 'skipped']);
    const m = routineMetrics([newer, null, older], TODAY);
    expect(m?.cells.map((c) => c.date)).toEqual(['2026-11-28', '2026-12-03']);
    expect(day(m, '2026-11-28')).toMatchObject({ due: 1, fraction: 1 });
  });

  it('no records at all: dashes, not zero percent', () => {
    expect(routineMetrics([grid(['2026-12-04', 'today'])], TODAY)).toMatchObject({
      tracked: 0,
      percent: null,
    });
  });
});
