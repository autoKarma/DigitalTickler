import { motion } from 'framer-motion';
import type { ProjectLine } from '@domain/advance';
import { transitionFor } from '@ui/motion/presets';
import styles from './Today.module.css';

export interface ProjectLinesProps {
  lines: readonly ProjectLine[];
  onTick: (line: ProjectLine, checked: boolean) => void;
  /** Opens the line's subtask card (D-117). */
  onOpen: (line: ProjectLine) => void;
  /** More lines than fit even when the card is three slots tall: the list scrolls. */
  overflowing?: boolean;
  disabled?: boolean;
}

/**
 * A project card's subtasks on Today (6.2b, D-117): a checklist like a routine card's. The
 * box ticks a subtask; a ticked line stays, struck through, and glides below the open ones
 * (D-120). The text opens its card. A line
 * whose card is scheduled shows that tab's abbreviation. The card grows to three slots to
 * show them (D-119), then the list scrolls. It lies over the card's tap halves only where
 * its lines are.
 */
export function ProjectLines({
  lines,
  onTick,
  onOpen,
  overflowing = false,
  disabled = false,
}: ProjectLinesProps) {
  if (lines.length === 0) return null;
  return (
    <ul
      className={styles.projectLines}
      aria-label="Subtasks"
      data-overflowing={overflowing || undefined}
    >
      {lines.map((row) => {
        const text = row.line.text.trim();
        return (
          <motion.li
            key={row.line.id}
            layout="position"
            transition={transitionFor('base')}
            className={styles.projectLine}
            data-done={row.line.checked || undefined}
          >
            <input
              type="checkbox"
              className={styles.projectCheck}
              checked={row.line.checked}
              disabled={disabled}
              aria-label={`Done: ${text}`}
              onChange={(event) => {
                onTick(row, event.target.checked);
              }}
            />
            {row.card ? (
              <button
                type="button"
                className={styles.projectLineText}
                disabled={disabled}
                aria-label={`Open “${text}”`}
                onClick={() => {
                  onOpen(row);
                }}
              >
                {text}
              </button>
            ) : (
              <span className={styles.projectLineText}>{text}</span>
            )}
            {row.place && (
              <abbr
                className={styles.projectPlace}
                title={row.place.label}
                aria-label={`In ${row.place.label}`}
              >
                {row.place.abbreviation}
              </abbr>
            )}
          </motion.li>
        );
      })}
    </ul>
  );
}
