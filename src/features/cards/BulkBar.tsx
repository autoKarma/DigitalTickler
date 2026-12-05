import { useRef } from 'react';
import { useToastLift } from '@ui/Toast/useToastLift';
import { cardCount } from './bulkMessages';
import styles from './Cards.module.css';

export interface BulkBarProps {
  count: number;
  /** Every selected card is archived: Restore instead of Archive. */
  archived: boolean;
  onMove: () => void;
  onChangeType: () => void;
  onArchive: () => void;
  onRestore: () => void;
  /** Color and Metrics (part 7.2d). */
  onMore: () => void;
  onDelete: () => void;
}

/** The bar along the bottom while cards are selected (D-135): how many, and what to do. */
export function BulkBar({
  count,
  archived,
  onMove,
  onChangeType,
  onArchive,
  onRestore,
  onMore,
  onDelete,
}: BulkBarProps) {
  const bar = useRef<HTMLDivElement>(null);
  useToastLift(bar);
  const none = count === 0;
  return (
    <div ref={bar} className={styles.bulkBar} role="toolbar" aria-label="Selected cards">
      <p className={styles.bulkCount} aria-live="polite">
        {none ? 'Tap cards to select them' : `${cardCount(count)} selected`}
      </p>
      <div className={styles.bulkActions}>
        <button type="button" className={styles.bulkAction} disabled={none} onClick={onMove}>
          Move
        </button>
        <button type="button" className={styles.bulkAction} disabled={none} onClick={onChangeType}>
          Change type
        </button>
        <button
          type="button"
          className={styles.bulkAction}
          disabled={none}
          onClick={archived ? onRestore : onArchive}
        >
          {archived ? 'Restore' : 'Archive'}
        </button>
        <button type="button" className={styles.bulkAction} disabled={none} onClick={onMore}>
          More
        </button>
        <button
          type="button"
          className={styles.bulkAction}
          data-danger
          disabled={none}
          onClick={onDelete}
        >
          Delete
        </button>
      </div>
    </div>
  );
}
