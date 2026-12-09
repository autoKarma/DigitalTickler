import { useDraggable } from '@dnd-kit/core';
import type { Tab } from '@domain/model';
import { CalendarIcon, OpenIcon } from '@ui/icons/icons';
import styles from './CardEditor.module.css';
import { dragLabel } from '@ui/dnd/announcements';

/** Drag ids of a project's subtask lines in the editor (followed by the line's id). */
export const LINE_DRAG = 'line|';

export interface SubtaskLineEndProps {
  /** The line's id, for dragging it onto a tab. */
  lineId: string;
  /** The subtask's text, for the buttons' names. */
  text: string;
  /** Where its card is scheduled; null while it travels with the project. */
  place: Tab | null;
  /** Opens the folder menu to schedule the subtask (6.3b, D-121); left out once it's done. */
  onSchedule?: (() => void) | undefined;
  /** Opens the subtask's card; left out while the project is being written. */
  onOpen?: (() => void) | undefined;
}

/**
 * The end of a project's subtask line (D-117, D-121). The schedule button shows a calendar
 * while the subtask travels with the project, and the tab's abbreviation once it is
 * scheduled (WL 7.7.5.4): tapping it opens the folder menu, holding it picks the subtask up
 * to drop on a tab. The Open button opens the subtask's card.
 */
export function SubtaskLineEnd({ lineId, text, place, onSchedule, onOpen }: SubtaskLineEndProps) {
  const name = text.trim();
  return (
    <span className={styles.subtaskEnd}>
      {onSchedule && (
        <ScheduleButton lineId={lineId} name={name} place={place} onSchedule={onSchedule} />
      )}
      {onOpen && (
        <button
          type="button"
          className={styles.openSubtask}
          aria-label={`Open “${name}”`}
          onClick={onOpen}
        >
          <OpenIcon size="0.9em" />
        </button>
      )}
    </span>
  );
}

function ScheduleButton({
  lineId,
  name,
  place,
  onSchedule,
}: {
  lineId: string;
  name: string;
  place: Tab | null;
  onSchedule: () => void;
}) {
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: `${LINE_DRAG}${lineId}`,
    data: dragLabel(name),
  });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={styles.scheduleSubtask}
      // A tap opens the menu; holding picks the subtask up (`startsDrag`).
      data-drag-handle
      data-scheduled={place ? true : undefined}
      data-dragging={isDragging || undefined}
      aria-label={place ? `Schedule “${name}”, in ${place.label}` : `Schedule “${name}”`}
      title={place?.label}
      onClick={onSchedule}
      {...listeners}
    >
      {place ? (
        <span className={styles.place}>{place.abbreviation}</span>
      ) : (
        <CalendarIcon size="0.95em" />
      )}
    </button>
  );
}
