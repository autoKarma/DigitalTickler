/**
 * Finishing a project (WL 8.6, part 6.5, D-128): when its last subtask is ticked (or the
 * whole project is completed), the user celebrates, then archives it or reschedules it to do
 * it again, with every subtask unticked.
 */
import { touch, type Card, type ChecklistItem } from '../model/card';
import type { CardKind } from '../model/category';
import type { ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { TabSettings } from '../tabs/engine';
import { fileCard, type FileTarget } from './actions';

const filledLines = (card: Card) =>
  card.details.filter((b): b is ChecklistItem => b.type === 'checklist' && b.text.trim() !== '');

/** Every filled line is ticked (a project with no lines is never finished by its ticks). */
export function isFinished(project: Card): boolean {
  const lines = filledLines(project);
  return lines.length > 0 && lines.every((l) => l.checked);
}

/** A save that ticks a filed project's last open line: time to celebrate. */
export function finishesProject(before: Card | undefined, after: Card, kind: CardKind): boolean {
  return (
    kind === 'project' &&
    before?.status === 'active' &&
    after.status === 'active' &&
    !isFinished(before) &&
    isFinished(after)
  );
}

/** Archive: the project goes behind the Archive tab. */
export function archiveProject(
  project: Card,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): Card {
  return fileCard(project, { tabId: 'archive' }, today, settings, ctx);
}

export interface RedoneProject {
  project: Card;
  subtasks: Card[];
}

/**
 * Reschedule, to do it again (D-128): every line is unticked and the project is filed where
 * the user picked, active again. Its subtask cards reopen and travel with it again, no
 * longer scheduled. Their past completions stay in their metrics.
 */
export function redoProject(
  project: Card,
  subtasks: readonly Card[],
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): RedoneProject {
  const unticked: Card = {
    ...project,
    status: 'active',
    doneAt: null,
    details: project.details.map((b) => (b.type === 'checklist' ? { ...b, checked: false } : b)),
  };
  return {
    project: fileCard(unticked, target, today, settings, ctx),
    subtasks: subtasks.map((card) => ({
      ...touch(card, ctx.clock),
      status: 'active',
      doneAt: null,
      tabId: null,
      dueDate: null,
      movedFrom: null,
      needsReschedule: false,
    })),
  };
}
