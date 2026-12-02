import type { CSSProperties } from 'react';
import { categorySwatch, swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import { sampleCards } from './sampleCards';
import styles from './MiniCardBox.module.css';

export interface MiniCardBoxProps {
  /** Accessible name, e.g. "Card box" or "This week". */
  label: string;
  /** The cards inside, front to back. Only their colors are drawn. */
  cards: readonly { categoryId: string }[];
  /** Width in px. */
  width?: number;
  onSelect?: (() => void) | undefined;
}

/** The miniature index-card box: empty, or with colored card edges peeking out (WL 3, 8.1). */
export function MiniCardBox({ label, cards, width = 56, onSelect }: MiniCardBoxProps) {
  const theme = useTheme();
  const shown = sampleCards(cards);
  const name =
    cards.length === 0
      ? `${label}, empty`
      : `${label}, ${String(cards.length)} card${cards.length === 1 ? '' : 's'}`;
  const style = { '--box-width': `${String(width)}px` } as CSSProperties;

  const content = (
    <>
      <span className={styles.back} aria-hidden="true" />
      <span className={styles.cards} aria-hidden="true">
        {shown
          .map((card, index) => (
            <span
              key={index}
              className={styles.sliver}
              data-category={card.categoryId}
              style={{
                ...swatchVars(categorySwatch(theme, card.categoryId)),
                ['--i' as string]: String(shown.length - 1 - index),
              }}
            />
          ))
          .reverse()}
      </span>
      <span className={styles.front} aria-hidden="true" />
    </>
  );

  return onSelect === undefined ? (
    <span className={styles.box} style={style} role="img" aria-label={name}>
      {content}
    </span>
  ) : (
    <button type="button" className={styles.box} style={style} onClick={onSelect} aria-label={name}>
      {content}
    </button>
  );
}
