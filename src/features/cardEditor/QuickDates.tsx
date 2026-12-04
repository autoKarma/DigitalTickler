import type { QuickFileChip } from '@domain/advance';
import type { TabId } from '@domain/model';
import { CalendarIcon } from '@ui/icons/icons';
import styles from './CardEditor.module.css';

/** Keeps the phone keyboard up: the tap lands before anything moves (D-103). */
const keepFocus = (event: React.PointerEvent) => {
  event.preventDefault();
};

/**
 * The quick date chips above the keyboard (D-103): Today · Tomorrow · Next week · Next
 * month file the card at once, like dropping it on that tab; More… goes to the date picker.
 */
export function QuickDates({
  chips,
  current,
  disabled,
  onFile,
  onMore,
}: {
  chips: readonly QuickFileChip[];
  /** The tab the card would be filed in now, marked as pressed. */
  current: TabId | null;
  disabled: boolean;
  onFile: (tabId: TabId) => void;
  onMore: () => void;
}) {
  return (
    <div className={styles.chips} role="group" aria-label="Quick file">
      {chips.map((chip) => (
        <button
          key={chip.label}
          type="button"
          className={styles.chip}
          aria-pressed={chip.tabId === current}
          disabled={disabled}
          onPointerDown={keepFocus}
          onClick={() => {
            onFile(chip.tabId);
          }}
        >
          {chip.label}
        </button>
      ))}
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
    </div>
  );
}
