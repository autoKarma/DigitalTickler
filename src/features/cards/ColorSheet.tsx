import type { Card } from '@domain/model';
import { CardColorPicker } from '@ui/CardColorPicker/CardColorPicker';
import { Button } from '@ui/Button/Button';
import { Sheet } from '@ui/Sheet/Sheet';
import { categorySwatch } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import { cardCount } from './bulkMessages';
import styles from './Cards.module.css';

export interface ColorSheetProps {
  /** The selected cards. */
  cards: readonly Card[];
  /** A chip's color, or null for the type's color. Tapping one applies it. */
  onApply: (color: string | null) => void;
  onClose: () => void;
}

/** Color for the selected cards (part 7.2d, D-141): tap a chip and it's done. */
export function ColorSheet({ cards, onApply, onClose }: ColorSheetProps) {
  const theme = useTheme();
  const first = cards[0];
  const same = <T,>(get: (c: Card) => T): T | undefined =>
    first !== undefined && cards.every((c) => get(c) === get(first)) ? get(first) : undefined;
  const type = same((c) => c.categoryId);
  return (
    <Sheet title={`Color for ${cardCount(cards.length)}`} onClose={onClose}>
      <CardColorPicker
        legend="Card color"
        hideLegend
        value={same((c) => c.color)}
        typeColor={type === undefined ? undefined : categorySwatch(theme, type).paper}
        onChange={onApply}
      />
      <div className={styles.choiceRow}>
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}
