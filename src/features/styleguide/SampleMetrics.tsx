import type { DayMark } from './demoData';
import styles from './StyleguidePage.module.css';

/** Style-guide stand-in for the metrics strip (the real one arrives in Phase 4). */
export function SampleMetrics({ days }: { days: DayMark[] }) {
  const done = days.filter((d) => d === 'done').length;
  const tracked = days.filter((d) => d !== 'blank').length;
  return (
    <div className={styles.metrics}>
      <span className={styles.squares} aria-hidden="true">
        {days.map((day, i) => (
          <span key={i} className={styles.square} data-mark={day} />
        ))}
      </span>
      <span className={styles.ratio}>
        {done}/{tracked}
      </span>
    </div>
  );
}

export function SampleSkipCount({ skips }: { skips: number }) {
  return (
    <div className={styles.metrics}>
      <span className={styles.ratio}>Skipped {skips}×</span>
    </div>
  );
}
