import { useId, useState } from 'react';
import type { Card } from '@domain/model';
import { CardColorPicker } from '@ui/CardColorPicker/CardColorPicker';
import { cardSwatch, categorySwatch } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import { cardColorPresets } from '@ui/tokens/palette';
import styles from './CardEditor.module.css';

export interface ColorRowProps {
  card: Pick<Card, 'categoryId' | 'color'>;
  onChange: (color: string | null) => void;
}

/**
 * The card's own color, under the type buttons (part 7.2d, D-141): folded away until
 * tapped, so it takes one line.
 */
export function ColorRow({ card, onChange }: ColorRowProps) {
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const panel = useId();
  const name =
    card.color === null
      ? 'Type’s color'
      : (cardColorPresets.find((p) => p.color === card.color)?.name ?? 'Custom');
  return (
    <div className={styles.colorRow} data-open={open || undefined}>
      <button
        type="button"
        className={styles.colorToggle}
        aria-label={`Color: ${name}`}
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span
          className={styles.colorDot}
          style={{ background: cardSwatch(theme, card).paper }}
          aria-hidden="true"
        />
        <span aria-hidden="true">
          <span className={styles.colorWord}>Color</span>
          <span className={styles.colorName}>: {name}</span>
        </span>
        <span className={styles.colorChevron} aria-hidden="true">
          {open ? '▴' : '▾'}
        </span>
      </button>
      {open && (
        <div id={panel} className={styles.colorPanel}>
          <CardColorPicker
            legend="Card color"
            hideLegend
            value={card.color}
            typeColor={categorySwatch(theme, card.categoryId).paper}
            onChange={onChange}
          />
        </div>
      )}
    </div>
  );
}
