/**
 * A routine's routine-wide metrics (WL 7.7.1.7; D-110): one square per day, shaded by
 * how much of the routine was done that day, and completed over tracked across its items.
 * Built from the items' own metrics, so each item's settings (off, reset) carry over.
 */
import type { LocalDate } from '../model/localDate';
import type { CardMetrics, GridMetrics } from './cardMetrics';
import type { MetricsPeriod } from './interval';

export interface RoutineDay {
  date: LocalDate;
  /** Blank: nothing marked (a past day); today: nothing marked yet; shaded: see fraction. */
  state: 'blank' | 'today' | 'shaded';
  completed: number;
  skipped: number;
  /** Items with a square that day. */
  due: number;
  /**
   * Share done, 0–1: completed over completed + skipped on a past day (blanks aren't
   * counted, D-088); completed over due today, so it fills in as items are ticked.
   * Null while nothing is marked.
   */
  fraction: number | null;
  /** Today, with items still to do. */
  open: boolean;
}

export interface RoutineMetrics {
  type: 'grid';
  /** The first item's period (items share one unless a card's settings differ). */
  period: MetricsPeriod;
  /** Oldest first. */
  cells: RoutineDay[];
  completed: number;
  skipped: number;
  tracked: number;
  /** Whole percent completed of tracked; null while nothing is tracked. */
  percent: number | null;
}

/** The routine's metrics from its items' metrics, or null when no item has a grid. */
export function routineMetrics(
  items: readonly (CardMetrics | null)[],
  today: LocalDate,
): RoutineMetrics | null {
  const grids = items.filter((m): m is GridMetrics => m?.type === 'grid');
  if (grids.length === 0) return null;

  const days = new Map<LocalDate, { completed: number; skipped: number; due: number }>();
  for (const grid of grids) {
    for (const cell of grid.cells) {
      const day = days.get(cell.date) ?? { completed: 0, skipped: 0, due: 0 };
      day.due += 1;
      if (cell.state === 'completed') day.completed += 1;
      if (cell.state === 'skipped' || cell.state === 'skippedForNow') day.skipped += 1;
      days.set(cell.date, day);
    }
  }

  const cells = [...days.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([date, { completed, skipped, due }]): RoutineDay => {
      const marked = completed + skipped;
      const isToday = date === today;
      const open = isToday && marked < due;
      if (marked === 0) {
        return {
          date,
          state: isToday ? 'today' : 'blank',
          completed,
          skipped,
          due,
          fraction: null,
          open,
        };
      }
      const fraction = completed / (isToday ? due : marked);
      return { date, state: 'shaded', completed, skipped, due, fraction, open };
    });

  const completed = grids.reduce((sum, g) => sum + g.completed, 0);
  const skipped = grids.reduce((sum, g) => sum + g.skipped, 0);
  const tracked = completed + skipped;
  return {
    type: 'grid',
    period: grids[0]?.period ?? { interval: 'manual', start: null, end: null },
    cells,
    completed,
    skipped,
    tracked,
    percent: tracked === 0 ? null : Math.round((completed * 100) / tracked),
  };
}
