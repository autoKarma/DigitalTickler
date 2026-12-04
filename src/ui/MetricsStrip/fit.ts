/** How many squares the metrics strip shows (D-092). */

/** Rows of squares at most (D-093). */
export const STRIP_ROWS = 2;

export interface StripFitInput {
  /** Room for the squares, in px. */
  width: number;
  /** One square's width, in px. */
  square: number;
  gap: number;
  rows?: number;
}

/** Squares that fit in `rows` rows of `width`; Infinity when nothing is measured yet. */
export function stripCapacity({ width, square, gap, rows = STRIP_ROWS }: StripFitInput): number {
  if (!(width > 0) || !(square > 0)) return Infinity;
  const perRow = Math.max(1, Math.floor((width + gap) / (square + gap)));
  return perRow * rows;
}

/** The latest `capacity` items, oldest first: the oldest drop off the start. */
export function latest<T>(items: readonly T[], capacity: number): readonly T[] {
  return items.length > capacity ? items.slice(items.length - capacity) : items;
}

/** "12/15" or "80%" (D-093, D-099); "–" while nothing is tracked. */
export function metricsNumber(
  completed: number,
  tracked: number,
  display: 'ratio' | 'percent',
): string {
  if (tracked === 0) return '–';
  return display === 'percent'
    ? `${String(Math.round((completed * 100) / tracked))}%`
    : `${String(completed)}/${String(tracked)}`;
}
