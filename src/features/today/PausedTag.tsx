import { PauseIcon } from '@ui/icons/icons';
import type { PausedLabel } from './pausedLabel';
import styles from './Today.module.css';

/** The dashed tag on a paused card (D-139): a pause icon, then e.g. "till Sat". */
export function PausedTag({ label }: { label: PausedLabel }) {
  return (
    <span className={`${styles.pulledTag ?? ''} ${styles.pausedTag ?? ''}`}>
      <PauseIcon size="1.1em" />
      {label.short !== '' && <span aria-hidden="true">{label.short}</span>}
      <span className={styles.visuallyHidden}>{label.full}</span>
    </span>
  );
}
