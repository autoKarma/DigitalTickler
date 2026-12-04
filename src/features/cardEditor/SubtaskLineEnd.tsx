import type { Tab } from '@domain/model';
import { OpenIcon } from '@ui/icons/icons';
import styles from './CardEditor.module.css';

export interface SubtaskLineEndProps {
  /** The subtask's text, for the button's name. */
  text: string;
  /** Where its card is scheduled; null while it travels with the project. */
  place: Tab | null;
  onOpen: () => void;
}

/**
 * The end of a project's subtask line (D-117): the tab its card is scheduled in, as a short
 * tag (WL 7.7.5.4), and a button that opens the card, to date it like any one-time card.
 */
export function SubtaskLineEnd({ text, place, onOpen }: SubtaskLineEndProps) {
  return (
    <span className={styles.subtaskEnd}>
      {place && (
        <abbr className={styles.place} title={place.label} aria-label={`In ${place.label}`}>
          {place.abbreviation}
        </abbr>
      )}
      <button
        type="button"
        className={styles.openSubtask}
        aria-label={`Open “${text.trim()}”`}
        onClick={onOpen}
      >
        <OpenIcon size="0.9em" />
      </button>
    </span>
  );
}
