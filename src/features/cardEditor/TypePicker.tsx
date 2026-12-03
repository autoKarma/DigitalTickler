import type { Category, CategoryId } from '@domain/model';
import { categorySwatch, swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import styles from './CardEditor.module.css';

export interface TypePickerProps {
  categories: readonly Category[];
  value: CategoryId;
  onChange: (categoryId: CategoryId) => void;
}

/** The card types as large buttons just off the card (WL 7.4.6), each in its own color. */
export function TypePicker({ categories, value, onChange }: TypePickerProps) {
  const theme = useTheme();
  return (
    <div className={styles.types} role="radiogroup" aria-label="Card type">
      {categories.map((category) => (
        <button
          key={category.id}
          type="button"
          role="radio"
          aria-checked={category.id === value}
          className={styles.type}
          style={swatchVars(categorySwatch(theme, category.id))}
          onClick={() => {
            onChange(category.id);
          }}
        >
          {category.name}
        </button>
      ))}
    </div>
  );
}
