import { useId } from 'react';
import styles from './SwatchPicker.module.css';

/** One choice: a round swatch when it has a color, otherwise a small text chip. */
export interface SwatchChoice {
  /** What `onChange` reports. For a preset, its hex color. */
  id: string;
  /** Shown on a text chip; the accessible name of a swatch. */
  label: string;
  color?: string | undefined;
}

export interface SwatchPickerProps {
  legend: string;
  choices: readonly SwatchChoice[];
  /** A choice's id, or a hex color for a custom one. */
  value: string;
  onChange: (value: string) => void;
  /** Offer the system color picker as the last choice. */
  custom?: boolean;
}

const HEX = /^#[0-9a-f]{6}$/i;

/**
 * A row of color choices (part 4.3): text chips such as "Default", soft preset swatches,
 * and optionally a custom color from the system picker. Radios, so the arrow keys work.
 */
export function SwatchPicker({ legend, choices, value, onChange, custom }: SwatchPickerProps) {
  const name = useId();
  const isCustom = custom === true && !choices.some((c) => c.id === value) && HEX.test(value);
  return (
    <fieldset className={styles.picker}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.choices}>
        {choices.map((choice) => (
          <label
            key={choice.id}
            className={choice.color ? styles.swatch : styles.chip}
            style={choice.color ? { background: choice.color } : undefined}
            title={choice.color ? choice.label : undefined}
          >
            <input
              type="radio"
              name={name}
              className={styles.radio}
              value={choice.id}
              checked={value === choice.id}
              aria-label={choice.color ? choice.label : undefined}
              onChange={() => {
                onChange(choice.id);
              }}
            />
            {!choice.color && <span>{choice.label}</span>}
          </label>
        ))}
        {custom && (
          <label
            className={[styles.swatch, styles.custom].join(' ')}
            style={isCustom ? { background: value } : undefined}
            data-selected={isCustom || undefined}
            title="Custom color"
          >
            <input
              type="color"
              className={styles.radio}
              aria-label="Custom color"
              value={isCustom ? value.toLowerCase() : '#cccccc'}
              onChange={(event) => {
                onChange(event.target.value);
              }}
            />
            {!isCustom && (
              <span className={styles.plus} aria-hidden="true">
                +
              </span>
            )}
          </label>
        )}
      </div>
    </fieldset>
  );
}
