import { useId, type ReactNode } from 'react';
import { PencilIcon } from '@ui/icons/icons';
import { cardSwatch, doneSwatch, swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import styles from './IndexCard.module.css';

export interface IndexCardProps {
  /** Category id (built-in or custom); picks the card color from the theme. */
  categoryId: string;
  /** The card's own color (part 7.2d, D-141), over its type's. */
  color?: string | null | undefined;
  /** The card's tab: Weekly and Monthly cards have their own colors (D-174). */
  tabId?: string | null | undefined;
  /** Done this week or month (D-175): drawn a shade darker. */
  done?: boolean;
  /** Category name shown in the top-left corner. */
  categoryLabel: string;
  /** Optional zone or other grouping, shown under the category. */
  zone?: string | undefined;
  /**
   * Something small under the category, above any overlay: e.g. the tag naming a subtask
   * card's project (D-117). Kept in the corner, clear of the Today view's tap halves.
   */
  badge?: ReactNode;
  title: string;
  /**
   * Replaces the title heading with an editable field (the card editor). The card is then
   * named by `title`, or "New card" when that is empty.
   */
  titleField?: ReactNode;
  /** Notes / details area (free text and checklists). Blank by default. */
  children?: ReactNode;
  /** Metrics strip content for the bottom fifth. */
  metrics?: ReactNode;
  /** When set, the card is "finished" and shows the pencil (edit) button. */
  onEdit?: (() => void) | undefined;
  headingLevel?: 2 | 3 | 4;
  /** Stretch to the height of the parent (a 2- or 3-slot card) instead of keeping 3×5. */
  fill?: boolean;
  /**
   * Laid over the whole card, under the pencil: e.g. the Today view's tap halves (WL 8.4).
   */
  overlay?: ReactNode;
  /** Let the notes area scroll instead of clipping (while editing a long card). */
  scrollNotes?: boolean;
  /**
   * The card has no metrics (ideas, projects): the notes take the metrics band too, e.g. so
   * more of a project's subtasks show (6.2b).
   */
  noMetrics?: boolean;
  className?: string | undefined;
}

/** A 3×5 index card (WL 7.4). Purely presentational. */
export function IndexCard({
  categoryId,
  color = null,
  tabId = null,
  done = false,
  categoryLabel,
  zone,
  badge,
  title,
  titleField,
  children,
  metrics,
  onEdit,
  headingLevel = 3,
  fill = false,
  scrollNotes = false,
  noMetrics = false,
  overlay,
  className,
}: IndexCardProps) {
  const theme = useTheme();
  const titleId = useId();
  const swatch = cardSwatch(theme, { categoryId, color, tabId });
  const Heading = `h${String(headingLevel)}` as 'h3';
  const classes = [styles.card, fill ? styles.fill : '', className ?? ''].filter(Boolean).join(' ');

  return (
    <article
      className={classes}
      style={swatchVars(done ? doneSwatch(swatch) : swatch)}
      aria-labelledby={titleField === undefined ? titleId : undefined}
      aria-label={titleField === undefined ? undefined : title.trim() || 'New card'}
      data-category={categoryId}
      data-done={done || undefined}
    >
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.corner}>
            <span className={styles.category}>{categoryLabel}</span>
            {zone !== undefined && zone !== '' && <span className={styles.zone}>{zone}</span>}
            {badge}
          </div>
          {onEdit !== undefined && (
            <button
              type="button"
              className={styles.edit}
              onClick={onEdit}
              aria-label={`Edit ${title}`}
            >
              <PencilIcon size="1.15em" />
            </button>
          )}
          {titleField === undefined ? (
            <Heading id={titleId} className={styles.title}>
              {title}
            </Heading>
          ) : (
            <div className={styles.titleField}>{titleField}</div>
          )}
        </div>
        <div
          className={[
            styles.notes,
            scrollNotes ? styles.scroll : '',
            noMetrics ? styles.toBottom : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {children}
        </div>
        {!noMetrics && <div className={styles.metrics}>{metrics}</div>}
      </div>
      {overlay !== undefined && <div className={styles.overlay}>{overlay}</div>}
    </article>
  );
}
