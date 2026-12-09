import { useDraggable } from '@dnd-kit/core';
import { motion } from 'framer-motion';
import type { ProjectLine } from '@domain/advance';
import { transitionFor } from '@ui/motion/presets';
import { CalendarIcon } from '@ui/icons/icons';
import styles from './Today.module.css';
import { dragLabel } from '@ui/dnd/announcements';

/** Drag ids of subtask lines on a project card (card ids never contain this). */
export const SUBTASK_DRAG = 'subtask|';

export interface ProjectLinesProps {
  lines: readonly ProjectLine[];
  onTick: (line: ProjectLine, checked: boolean) => void;
  /** Opens the line's subtask card (D-117). */
  onOpen: (line: ProjectLine) => void;
  /** Opens the folder menu to schedule the line's subtask card (6.3a, D-121). */
  onSchedule: (line: ProjectLine) => void;
  /** More lines than fit even when the card is three slots tall: the list scrolls. */
  overflowing?: boolean;
  disabled?: boolean;
}

/**
 * A project card's subtasks on Today (6.2b, D-117): a checklist like a routine card's. The
 * box ticks a subtask; a ticked line stays, struck through, and glides below the open ones
 * (D-120). The text opens its card. An open line ends with its schedule button: a calendar
 * while the subtask travels with the project, the tab's abbreviation once it is scheduled.
 * Holding a line picks the subtask up, to drop it on a folder (6.3a, D-121). The card grows
 * to three slots to show the lines (D-119), then the list scrolls. It lies over the card's
 * tap halves only where its lines are.
 */
export function ProjectLines({
  lines,
  onTick,
  onOpen,
  onSchedule,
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
      {lines.map((row, index) => (
        <Line
          key={row.line.id}
          row={row}
          place={index}
          onTick={onTick}
          onOpen={onOpen}
          onSchedule={onSchedule}
          disabled={disabled}
        />
      ))}
    </ul>
  );
}

function Line({
  row,
  onTick,
  onOpen,
  onSchedule,
  disabled,
  place,
}: Pick<ProjectLinesProps, 'onTick' | 'onOpen' | 'onSchedule'> & {
  row: ProjectLine;
  /** Where the line is in the list: it slides only when this changes (D-180). */
  place: number;
  disabled: boolean;
}) {
  const text = row.line.text.trim();
  const card = row.line.checked ? undefined : row.card;
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: `${SUBTASK_DRAG}${row.card?.id ?? row.line.id}`,
    disabled: disabled || card === undefined,
    data: dragLabel(text),
  });
  return (
    <motion.li
      ref={setNodeRef}
      layout="position"
      // Measured only when the line moves, not on every render: with many project cards
      // (a folder), measuring them all held up opening it (11.2, D-180).
      layoutDependency={place}
      transition={transitionFor('base')}
      className={styles.projectLine}
      data-done={row.line.checked || undefined}
      data-dragging={isDragging || undefined}
      {...listeners}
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
          // A tap opens the card; holding the text picks the subtask up.
          data-drag-handle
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
      {card && (
        <button
          type="button"
          className={styles.projectSchedule}
          data-scheduled={row.place ? true : undefined}
          disabled={disabled}
          aria-label={
            row.place ? `Schedule “${text}”, in ${row.place.label}` : `Schedule “${text}”`
          }
          title={row.place?.label}
          onClick={() => {
            onSchedule(row);
          }}
        >
          {row.place ? row.place.abbreviation : <CalendarIcon />}
        </button>
      )}
    </motion.li>
  );
}
