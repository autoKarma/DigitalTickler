import type { Card, CardKind } from '@domain/model';
import { CheckIcon, PencilIcon, SkipIcon } from '@ui/icons/icons';
import { IndexCard } from '@ui/IndexCard/IndexCard';
import styles from './Today.module.css';

export interface TodayCardProps {
  card: Card;
  kind: CardKind;
  categoryLabel: string;
  /** Left half (WL 8.4). */
  onComplete: () => void;
  /** Right half: skip; ideas and projects open instead (D-081). */
  onSkip: () => void;
  /** The pencil, and the right half of idea and project cards. */
  onEdit: () => void;
  disabled?: boolean;
}

/** Ideas and projects have no metrics, so they can't be skipped. */
const opensInstead = (kind: CardKind) => kind === 'idea' || kind === 'project';

/**
 * A card on the Today table: tap the left half to complete it, the right half to skip it
 * (WL 8.4). Faint corner marks show which half is which; a pressed half is tinted. Holding
 * either half picks the card up, to drag it to a folder (D-083).
 */
export function TodayCard({
  card,
  kind,
  categoryLabel,
  onComplete,
  onSkip,
  onEdit,
  disabled = false,
}: TodayCardProps) {
  const opens = opensInstead(kind);
  return (
    <IndexCard
      categoryId={card.categoryId}
      categoryLabel={categoryLabel}
      title={card.title}
      onEdit={onEdit}
      overlay={
        <>
          <button
            type="button"
            className={styles.half}
            data-half="done"
            data-drag-handle
            aria-label={`Done: ${card.title}`}
            disabled={disabled}
            onClick={onComplete}
          >
            <CheckIcon size="1.1em" className={styles.hint} />
          </button>
          <button
            type="button"
            className={styles.half}
            data-half={opens ? 'open' : 'skip'}
            data-drag-handle
            aria-label={`${opens ? 'Open' : 'Skip'}: ${card.title}`}
            disabled={disabled}
            onClick={opens ? onEdit : onSkip}
          >
            {opens ? (
              <PencilIcon size="1.1em" className={styles.hint} />
            ) : (
              <SkipIcon size="1.1em" className={styles.hint} />
            )}
          </button>
        </>
      }
    />
  );
}
