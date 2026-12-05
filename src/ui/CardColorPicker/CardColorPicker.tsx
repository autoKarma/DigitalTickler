import { useId } from 'react';
import { cardColorPresets } from '@ui/tokens/palette';
import styles from './CardColorPicker.module.css';

export interface CardColorPickerProps {
  legend: string;
  /** The card's own color; null: its type's; undefined: mixed (cards with different colors). */
  value: string | null | undefined;
  /** The type's color, shown on the "Type's color" chip (left out for mixed types). */
  typeColor?: string | undefined;
  onChange: (color: string | null) => void;
  /** Hide the legend (when a heading already names the picker). */
  hideLegend?: boolean;
  /** The first chip's name, for null (part 7.3b: "Default" for a type or a tab). */
  defaultLabel?: string;
  /** No first chip: a color must be picked (a type of the user's own, D-152). */
  noDefault?: boolean;
}

/**
 * A card's own color (part 7.2d, D-141): "Type's color", then 36 chips in rows of six (pastels,
 * then bolder colors and neons; D-143). Radios, so the arrow keys move between them.
 */
export function CardColorPicker({
  legend,
  value,
  typeColor,
  onChange,
  hideLegend = false,
  defaultLabel = 'Type’s color',
  noDefault = false,
}: CardColorPickerProps) {
  const name = useId();
  const current = value?.toLowerCase() ?? value;
  return (
    <fieldset className={styles.picker}>
      <legend className={hideLegend ? styles.hidden : styles.legend}>{legend}</legend>
      {!noDefault && (
        <label className={styles.typeChip}>
          <input
            type="radio"
            name={name}
            className={styles.radio}
            checked={current === null}
            onChange={() => {
              onChange(null);
            }}
          />
          {typeColor !== undefined && (
            <span className={styles.dot} style={{ background: typeColor }} aria-hidden="true" />
          )}
          <span>{defaultLabel}</span>
        </label>
      )}
      <div className={styles.grid}>
        {cardColorPresets.map(({ name: label, color }) => (
          <label key={color} className={styles.swatch} style={{ background: color }} title={label}>
            <input
              type="radio"
              name={name}
              className={styles.radio}
              aria-label={label}
              checked={current === color}
              onChange={() => {
                onChange(color);
              }}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
