import { useId } from 'react';
import styles from './Stepper.module.css';

export interface StepperProps {
  /** Visible label; also names the − and + buttons for screen readers. */
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  /** Optional words after the number, e.g. "cards". */
  unit?: string;
}

/**
 * A whole number with big − and + buttons (part 7.3a): no keyboard needed on a phone.
 * A value outside the range moves toward it with the first tap.
 */
export function Stepper({ label, value, min, max, onChange, unit }: StepperProps) {
  const labelId = useId();
  const step = (by: number) => {
    onChange(Math.min(max, Math.max(min, value + by)));
  };
  return (
    <div className={styles.stepper} role="group" aria-labelledby={labelId}>
      <span id={labelId} className={styles.label}>
        {label}
      </span>
      <div className={styles.controls}>
        <button
          type="button"
          className={styles.button}
          aria-label={`Fewer: ${label}`}
          disabled={value <= min}
          onClick={() => {
            step(-1);
          }}
        >
          −
        </button>
        <output className={styles.value} aria-live="polite">
          {value}
          {unit !== undefined && <span className={styles.unit}> {unit}</span>}
        </output>
        <button
          type="button"
          className={styles.button}
          aria-label={`More: ${label}`}
          disabled={value >= max}
          onClick={() => {
            step(1);
          }}
        >
          +
        </button>
      </div>
    </div>
  );
}
