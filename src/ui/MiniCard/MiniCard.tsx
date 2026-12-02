import type { CSSProperties } from 'react';
import { categorySwatch, swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import styles from './MiniCard.module.css';

export interface MiniCardProps {
  categoryId: string;
  title: string;
  /** Width in px (height follows the 3×5 ratio). */
  width?: number;
  /** Categories of cards stacked underneath (e.g. white subtask cards under a project). */
  underneath?: readonly string[];
  /** When set, the mini card is a button. */
  onSelect?: (() => void) | undefined;
}

const MAX_VISIBLE_UNDER = 3;

/** A miniature index card: completed cards, card stacks, card-box previews. */
export function MiniCard({
  categoryId,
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
        .map((id, index) => (
          <span
            key={index}
            className={styles.under}
            aria-hidden="true"
            style={{
              ...swatchVars(categorySwatch(theme, id)),
              ['--depth' as string]: String(visibleUnder.length - index),
            }}
          />
        ))
        .reverse()}
      <span className={styles.face} style={swatchVars(categorySwatch(theme, categoryId))}>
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
