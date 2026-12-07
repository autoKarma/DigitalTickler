import type { QuickFileChip } from '@domain/advance';
import { CalendarIcon } from '@ui/icons/icons';
import styles from './CardEditor.module.css';

/** Keeps the phone keyboard up: the tap lands before anything moves (D-103). */
const keepFocus = (event: React.PointerEvent) => {
  event.preventDefault();
};

/**
 * The quick date chips above the keyboard (D-103): Today · Tomorrow · Next week · Next
 * month file the card at once, like dropping it on that tab; More… goes to the date picker.
 * In Daily / Weekly / Monthly they are Today · Daily · Weekly · Monthly (D-173, D-174).
 */
export function QuickDates({
  chips,
  pressed,
  disabled,
  onFile,
  onMore,
}: {
  chips: readonly QuickFileChip[];
  /** Whether a chip stands for where the card would be filed now (shown as pressed). */
  pressed: (chip: QuickFileChip) => boolean;
  disabled: boolean;
  onFile: (chip: QuickFileChip) => void;
  /** More… (the date picker); none for a card without a date. */
  onMore?: (() => void) | undefined;
}) {
  return (
    <div className={styles.chips} role="group" aria-label="Quick file">
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          className={styles.chip}
          aria-pressed={pressed(chip)}
          disabled={disabled}
          onPointerDown={keepFocus}
          onClick={() => {
            onFile(chip);
          }}
        >
          {chip.label}
        </button>
      ))}
      {onMore && (
        <button
          type="button"
          className={styles.chip}
          disabled={disabled}
          onPointerDown={keepFocus}
          aria-label="Pick a day…"
          title="Pick a day…"
          onClick={onMore}
        >
          <CalendarIcon size={18} />
        </button>
      )}
    </div>
  );
}
