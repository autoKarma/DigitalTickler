import { subtaskMenuTabs, type SubtaskTarget } from '@domain/advance';
import type { Card, ChecklistItem, LocalDate, Tab } from '@domain/model';
import type { TabSettings } from '@domain/tabs';
import { FolderMenu } from '@features/today/FolderMenu';

export interface SubtaskMenuProps {
  /** The line being scheduled, or null when the menu is closed. */
  line: ChecklistItem | null;
  /** The card the menu is about (the subtask's, or the project while it has none). */
  card: Card;
  /** Where the subtask is scheduled now (null: it travels with the project). */
  place: Tab | null;
  today: LocalDate;
  settings: TabSettings;
  onSchedule: (line: ChecklistItem, target: SubtaskTarget) => void;
  onClose: () => void;
}

/** The folder menu for scheduling a subtask from the card editor (6.3b, D-121). */
export function SubtaskMenu({
  line,
  card,
  place,
  today,
  settings,
  onSchedule,
  onClose,
}: SubtaskMenuProps) {
  return (
    <FolderMenu
      card={line ? card : null}
      kind="oneTime"
      tabs={line ? subtaskMenuTabs(today, settings) : []}
      mode="tap"
      today={today}
      onFile={(target) => {
        if (line) onSchedule(line, target);
      }}
      onClose={onClose}
      schedule={
        line
          ? {
              name: line.text.trim(),
              scheduled: place !== null,
              onBack: () => {
                onSchedule(line, 'project');
              },
            }
          : undefined
      }
    />
  );
}
