import { useId } from 'react';
import { DAY_PARTS, type DayPart, type DayPartNames } from '@domain/model';
import styles from './AreaChoice.module.css';

export interface AreaChoiceProps {
  /** Read out for the group, and shown above it unless `hideLabel`. */
  label: string;
  hideLabel?: boolean;
  /** Narrow places (the folder menu): each choice as wide as its name, tighter padding. */
  compact?: boolean;
  names: DayPartNames;
  value: DayPart;
  onChange: (part: DayPart) => void;
}

/**
 * Morning · Afternoon · Evening as one row of three (part 11.4c, D-186): a radio group,
 * each choice on its area's tone, the current one marked.
 */
export function AreaChoice({
  label,
  hideLabel = false,
  compact = false,
  names,
  value,
  onChange,
}: AreaChoiceProps) {
  const name = useId();
  return (
    <fieldset className={styles.group}>
      <legend className={hideLabel ? styles.hidden : styles.label}>{label}</legend>
      <div className={styles.row} data-compact={compact || undefined}>
        {DAY_PARTS.map((part) => (
          <label key={part} className={styles.choice} data-area={part}>
            <input
              type="radio"
              name={name}
              checked={value === part}
              onChange={() => {
                onChange(part);
              }}
            />
            <span>{names[part]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
