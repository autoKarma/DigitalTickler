import type { CSSProperties } from 'react';
import { cardSwatch, swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import styles from './MiniCard.module.css';

/** A card drawn underneath: its type, or its type and its own color (D-141). */
export type UnderCard = string | { categoryId: string; color: string | null };

export interface MiniCardProps {
  categoryId: string;
  /** The card's own color (part 7.2d, D-141); none: its type's. */
  color?: string | null | undefined;
  /** The card's tab: Weekly and Monthly cards have their own colors (D-174). */
  tabId?: string | null | undefined;
  title: string;
  /** Width in px (height follows the 3×5 ratio). */
  width?: number;
  /** Cards stacked underneath (e.g. white subtask cards under a project). */
  underneath?: readonly UnderCard[];
  /** When set, the mini card is a button. */
  onSelect?: (() => void) | undefined;
}

const MAX_VISIBLE_UNDER = 3;

/** A miniature index card: completed cards, card stacks, card-box previews. */
export function MiniCard({
  categoryId,
  color = null,
  tabId = null,
  title,
  width = 72,
  underneath = [],
  onSelect,
}: MiniCardProps) {
  const theme = useTheme();
  const visibleUnder = underneath.slice(0, MAX_VISIBLE_UNDER);
  const style = { '--mini-width': `${String(width)}px` } as CSSProperties;
  const label =
    underneath.length > 0
      ? `${title}, with ${String(underneath.length)} more card${underneath.length === 1 ? '' : 's'}`
      : title;

  const content = (
    <>
      {visibleUnder
        .map((under, index) => (
          <span
            key={index}
            className={styles.under}
            aria-hidden="true"
            style={{
              ...swatchVars(
                cardSwatch(theme, typeof under === 'string' ? { categoryId: under } : under),
              ),
              ['--depth' as string]: String(visibleUnder.length - index),
            }}
          />
        ))
        .reverse()}
      <span
        className={styles.face}
        style={swatchVars(cardSwatch(theme, { categoryId, color, tabId }))}
      >
        <span aria-hidden="true">{title}</span>
      </span>
    </>
  );

  return onSelect === undefined ? (
    <span
      className={styles.mini}
      style={style}
      role="img"
      aria-label={label}
      data-category={categoryId}
    >
      {content}
    </span>
  ) : (
    <button
      type="button"
      className={styles.mini}
      style={style}
      onClick={onSelect}
      aria-label={label}
      data-category={categoryId}
    >
      {content}
    </button>
  );
}
