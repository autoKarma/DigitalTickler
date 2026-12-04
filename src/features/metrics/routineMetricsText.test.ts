import { describe, expect, it } from 'vitest';
import type { CardMetrics, RoutineDay } from '@domain/metrics';
import { localDate } from '@domain/model';
import { itemMetricsText, routineCell } from './routineMetricsText';

const day = (overrides: Partial<RoutineDay>): RoutineDay => ({
  date: localDate('2026-12-02'),
  state: 'shaded',
  completed: 0,
  skipped: 0,
  due: 2,
  fraction: null,
  open: false,
  ...overrides,
});

describe('routineCell', () => {
  it('a day all done or all skipped looks like any card’s day', () => {
    expect(routineCell(day({ fraction: 1 }))).toEqual({ state: 'completed' });
    expect(routineCell(day({ fraction: 0 }))).toEqual({ state: 'skipped' });
  });

  it('a day partly done is shaded by its share', () => {
    expect(routineCell(day({ fraction: 0.5 }))).toEqual({
      state: 'partial',
      fraction: 0.5,
      open: false,
    });
  });

  it('today with items left stays shaded and open, even when all so far are done', () => {
    expect(routineCell(day({ fraction: 1, open: true }))).toEqual({
      state: 'partial',
      fraction: 1,
      open: true,
    });
    expect(routineCell(day({ fraction: 0, open: true }))).toMatchObject({ state: 'partial' });
  });

  it('blank days and today before anything is marked pass through', () => {
    expect(routineCell(day({ state: 'blank' }))).toEqual({ state: 'blank' });
    expect(routineCell(day({ state: 'today', open: true }))).toEqual({ state: 'today' });
    expect(routineCell(day({ state: 'shaded', fraction: null }))).toEqual({ state: 'blank' });
  });
});

describe('itemMetricsText', () => {
  const grid: CardMetrics = {
    type: 'grid',
    period: { interval: 'month', start: localDate('2026-12-01'), end: localDate('2026-12-31') },
    cells: [],
    completed: 12,
    skipped: 3,
    tracked: 15,
    percent: 80,
  };

  it('gives the ratio or the percentage, and words for screen readers', () => {
    const items = new Map<string, CardMetrics | null>([
      ['a', grid],
      ['b', null],
      ['c', { type: 'skips', skipped: 1 }],
    ]);
    expect([...itemMetricsText(items, 'ratio')]).toEqual([
      ['a', { text: '12/15', label: '12 done, 3 skipped, this month' }],
    ]);
    expect(itemMetricsText(items, 'percent').get('a')?.text).toBe('80%');
  });
});
