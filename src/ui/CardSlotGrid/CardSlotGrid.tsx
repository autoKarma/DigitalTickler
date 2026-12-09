import { useRef, type CSSProperties, type ReactNode, type Ref } from 'react';
import { useFocusNextItem } from '@ui/focus/useFocusNextItem';
import type { Fit } from './fit';
import styles from './CardSlotGrid.module.css';

export interface CardSlotGridProps {
  /** Accessible name for the list of cards. */
  label: string;
  children: ReactNode;
  /**
   * Fixed columns and card width (from `fitCards`), so a chosen number of cards fits on
   * one screen. Without it, the columns follow the width.
   */
  fit?: Fit | undefined;
  /**
   * For long lists whose cards stay in their slots (no cards sliding between slots): cards
   * off screen are not laid out or painted until scrolled to (D-180).
   */
  skipOffscreen?: boolean;
  /**
   * The Today table's areas (D-182): the slots carry their area's tone, rows leave room
   * for the area labels, and `carrying` makes the tones stronger while a card is carried.
   */
  areas?: 'shown' | 'carrying' | undefined;
}

/**
 * Lays cards out "on the table" in a grid of 3×5 slots (WL 8.1–8.2).
 * 2 columns on phones, 3 on tablets, 4 on wide screens.
 */
export function CardSlotGrid({
  label,
  children,
  fit,
  skipOffscreen = false,
  areas,
}: CardSlotGridProps) {
  const list = useRef<HTMLUListElement>(null);
  // A card that leaves (done, filed) hands keyboard focus to the next one (D-181).
  useFocusNextItem(list, ':scope > li:not([data-empty])');
  const style =
    fit &&
    ({
      '--fit-cols': String(fit.columns),
      '--fit-width': `${String(fit.cardWidth)}px`,
    } as CSSProperties);
  return (
    <div className={styles.outer}>
      <ul
        ref={list}
        className={[styles.grid, fit && styles.fitted, skipOffscreen && styles.skipOffscreen]
          .filter(Boolean)
          .join(' ')}
        aria-label={label}
        style={style}
        data-columns={fit?.columns}
        data-skip-offscreen={skipOffscreen || undefined}
        data-areas={areas}
      >
        {children}
      </ul>
    </div>
  );
}

export interface CardSlotProps {
  /** Number of card slots this item fills, top to bottom (routine cards can be 2 or 3 long). */
  span?: 1 | 2 | 3 | undefined;
  /** Children to place in the slot; leave out for an empty slot (where a completed card was). */
  children?: ReactNode;
  /** On the Today table: the area it lies in (its tone), and the area's label above it. */
  area?: 'morning' | 'afternoon' | 'evening' | undefined;
  areaLabel?: string | undefined;
  /** While a card is carried over it: it would go just before or after this one. */
  drop?: 'before' | 'after' | undefined;
  /** For a drop target. */
  slotRef?: Ref<HTMLLIElement> | undefined;
}

export function CardSlot({ span = 1, children, area, areaLabel, drop, slotRef }: CardSlotProps) {
  const empty = children === undefined || children === null;
  const classes = [
    styles.slot,
    span === 2 ? styles.span2 : '',
    span === 3 ? styles.span3 : '',
    empty ? styles.empty : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <li
      ref={slotRef}
      className={classes}
      data-span={span}
      data-empty={empty || undefined}
      data-area={area}
      data-drop={drop}
    >
      {areaLabel !== undefined && <span className={styles.areaLabel}>{areaLabel}</span>}
      {children}
    </li>
  );
}
