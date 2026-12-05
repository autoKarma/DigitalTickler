import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { latest, metricsNumber, stripCapacity } from './fit';
import styles from './MetricsStrip.module.css';

export type StripCellState =
  | 'completed'
  | 'skipped'
  /** A skip that is only for now (D-091): diagonal gray stripes instead of solid gray (D-132). */
  | 'skippedForNow'
  | 'blank'
  | 'today'
  | 'partial';

export interface StripCell {
  state: StripCellState;
  /** Partial: the share done, 0–1, shading from the skipped gray to the done shade. */
  fraction?: number | undefined;
  /** Today, not finished yet: a dashed outline. */
  open?: boolean | undefined;
}

/** A daily or recurring card: a square per due day, and completed over tracked. */
export interface StripGrid {
  type: 'grid';
  /** Oldest first. */
  cells: readonly StripCell[];
  completed: number;
  skipped: number;
  /** Completed + skipped. */
  tracked: number;
}

/** A one-time card: how often it was skipped. */
export interface StripSkips {
  type: 'skips';
  skipped: number;
}

export interface MetricsStripProps {
  metrics: StripGrid | StripSkips;
  /** For screen readers, e.g. "this month". */
  periodLabel?: string | undefined;
  /** Null or unset = the card's slightly darker shade. */
  completeColor?: string | null | undefined;
  /** Null or unset = the theme's light gray. */
  skipColor?: string | null | undefined;
  /** "12/15" (the default) or "80%" (part 4.3). */
  display?: 'ratio' | 'percent' | undefined;
}

/**
 * The metrics strip in a card's bottom fifth (WL 7.5; D-093): up to two rows of squares,
 * the latest last, with completed over tracked (or a percentage) beside them; or "Skipped 2×" on a one-time
 * card that has been skipped (nothing before that).
 */
export function MetricsStrip({
  metrics,
  periodLabel,
  completeColor,
  skipColor,
  display = 'ratio',
}: MetricsStripProps) {
  const colors = {
    ...(completeColor ? { '--strip-complete': completeColor } : {}),
    ...(skipColor ? { '--strip-skip': skipColor } : {}),
  } as CSSProperties;

  if (metrics.type === 'skips') {
    if (metrics.skipped === 0) return null;
    const times = metrics.skipped === 1 ? 'time' : 'times';
    return (
      <div
        className={styles.strip}
        style={colors}
        role="img"
        aria-label={`Skipped ${String(metrics.skipped)} ${times}`}
        data-metrics="skips"
      >
        <span className={styles.count} aria-hidden="true">
          Skipped {metrics.skipped}×
        </span>
      </div>
    );
  }

  const label = [
    `${String(metrics.completed)} done`,
    `${String(metrics.skipped)} skipped`,
    ...(periodLabel ? [periodLabel] : []),
  ].join(', ');
  return (
    <div className={styles.strip} style={colors} role="img" aria-label={label} data-metrics="grid">
      <Squares cells={metrics.cells} />
      <span className={styles.count} aria-hidden="true">
        {numbers(metrics, display)}
      </span>
    </div>
  );
}

function numbers({ completed, tracked }: StripGrid, display: 'ratio' | 'percent'): string {
  return metricsNumber(completed, tracked, display);
}

/** The squares that fit in two rows; re-measured when the card changes size. */
function Squares({ cells }: { cells: StripGrid['cells'] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [capacity, setCapacity] = useState(Infinity);
  // Measured from a rendered square, so measure again once the first one is there.
  const hasCells = cells.length > 0;
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const style = getComputedStyle(element);
      const square = element.firstElementChild?.getBoundingClientRect().width ?? 0;
      setCapacity(
        stripCapacity({
          width: element.clientWidth,
          square,
          gap: parseFloat(style.columnGap) || 0,
        }),
      );
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, [hasCells]);
  const shown = latest(cells, capacity);
  return (
    <span ref={ref} className={styles.squares} aria-hidden="true">
      {shown.map((cell, i) => (
        <span
          key={cells.length - shown.length + i}
          className={styles.square}
          data-state={cell.state}
          data-open={cell.open === true ? true : undefined}
          style={
            cell.state === 'partial'
              ? ({
                  '--fill': `${String(Math.round((cell.fraction ?? 0) * 100))}%`,
                } as CSSProperties)
              : undefined
          }
        />
      ))}
    </span>
  );
}
