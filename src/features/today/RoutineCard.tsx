import { useId, type CSSProperties, type ReactNode } from 'react';
import type { Card, Routine, RoutineTextSize } from '@domain/model';
import { ROUTINE_HEAD_HEIGHT, routineText } from './routineCardSize';
import { CheckIcon, PencilIcon, SkipIcon } from '@ui/icons/icons';
import { categorySwatch, swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import styles from './RoutineCard.module.css';

/** An item's numbers: "12/15" (or "80%"), and how screen readers hear them. */
export interface ItemMetricsText {
  text: string;
  label: string;
}

export interface RoutineCardProps {
  routine: Routine;
  /** The items still to do today, in order. */
  items: readonly Card[];
  /** The category the card takes its color from (its items' daily category). */
  categoryId: string;
  textSize: RoutineTextSize;
  /** The card text size from Settings, which `asCards` follows (D-148). */
  fontScale?: number;
  /** More items than fit on three slots: the list scrolls (D-108). */
  overflowing?: boolean;
  onCompleteItem: (card: Card) => void;
  onSkipItem: (card: Card) => void;
  /** The left of the title: every item still to do is done (WL 8.3). */
  onCompleteAll: () => void;
  /** The right of the title: the rest is skipped for today (D-108). */
  onSkipAll: () => void;
  /** The pencil: opens the routine screen (part 5.2b, D-107). */
  onEdit?: () => void;
  /** The routine-wide metrics strip (part 5.3). */
  metrics?: ReactNode;
  /** Each item's numbers at the end of its line, by card id (part 5.3, D-110). */
  itemMetrics?: ReadonlyMap<string, ItemMetricsText> | undefined;
  disabled?: boolean;
}

/**
 * A routine card on the Today table (WL 8.2–8.3; part 5.2a): the routine's daily cards as a
 * checklist. Tap an item (its box or its title) to mark it done, the faint mark at the end
 * of its line to skip it. The title works like a card's halves: left completes them all,
 * right skips the rest; holding it picks the card up.
 */
export function RoutineCard({
  routine,
  items,
  categoryId,
  textSize,
  fontScale = 1,
  overflowing = false,
  onCompleteItem,
  onSkipItem,
  onCompleteAll,
  onSkipAll,
  onEdit,
  metrics,
  itemMetrics,
  disabled = false,
}: RoutineCardProps) {
  const theme = useTheme();
  const titleId = useId();
  const text = routineText(textSize, fontScale);
  const style = {
    ...swatchVars(categorySwatch(theme, categoryId)),
    '--routine-line': `${String(text.line)}px`,
    '--routine-font': `${String(text.font)}rem`,
    '--routine-head': `${String(ROUTINE_HEAD_HEIGHT)}px`,
  } as CSSProperties;
  return (
    <article
      className={styles.card}
      style={style}
      aria-labelledby={titleId}
      data-category={categoryId}
      data-routine={routine.id}
      data-text={textSize}
      data-editable={onEdit ? true : undefined}
    >
      <div className={styles.head}>
        <h3 id={titleId} className={styles.title}>
          <span className={styles.titleText}>{routine.name}</span>
        </h3>
        <button
          type="button"
          className={styles.half}
          data-half="done"
          data-drag-handle
          aria-label={`Done: all of ${routine.name}`}
          disabled={disabled}
          onClick={onCompleteAll}
        >
          <CheckIcon size="1em" className={styles.hint} />
        </button>
        <button
          type="button"
          className={styles.half}
          data-half="skip"
          data-drag-handle
          aria-label={`Skip the rest of ${routine.name}`}
          disabled={disabled}
          onClick={onSkipAll}
        >
          <SkipIcon size="1em" className={styles.hint} />
        </button>
        {onEdit && (
          <button
            type="button"
            className={styles.edit}
            aria-label={`Edit ${routine.name}`}
            disabled={disabled}
            onClick={onEdit}
          >
            <PencilIcon size="1em" />
          </button>
        )}
      </div>
      <ul
        className={styles.items}
        aria-label={`${routine.name} items`}
        data-overflowing={overflowing || undefined}
      >
        {items.map((item) => {
          const numbers = itemMetrics?.get(item.id);
          const numbersId = `${titleId}-${item.id}`;
          return (
            <li key={item.id} className={styles.item}>
              <button
                type="button"
                className={styles.check}
                aria-label={`Done: ${item.title}`}
                aria-describedby={numbers ? numbersId : undefined}
                disabled={disabled}
                onClick={() => {
                  onCompleteItem(item);
                }}
              >
                <span className={styles.box} aria-hidden="true" />
                <span className={styles.label}>{item.title}</span>
                {numbers && (
                  <>
                    <span className={styles.count} aria-hidden="true">
                      {numbers.text}
                    </span>
                    <span id={numbersId} hidden>
                      {numbers.label}
                    </span>
                  </>
                )}
              </button>
              <button
                type="button"
                className={styles.skip}
                aria-label={`Skip: ${item.title}`}
                disabled={disabled}
                onClick={() => {
                  onSkipItem(item);
                }}
              >
                <SkipIcon size="0.9em" className={styles.hint} />
              </button>
            </li>
          );
        })}
      </ul>
      <div className={styles.metrics}>{metrics}</div>
    </article>
  );
}
