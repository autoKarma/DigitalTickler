/**
 * Pressing File on a card being written (WL 7.7, 7.8; part 3.2). Checks what is still
 * missing, then finishes the card and puts it in the box.
 */
import {
  finishCard,
  problem,
  type Card,
  type CardKind,
  type FinishProblemCode,
  type LocalDate,
  type ModelContext,
  type Problem,
} from '../model';
import type { TabSettings } from '../tabs';
import { fileCard, type FileTarget } from './actions';

export type FileNewResult =
  { ok: true; card: Card } | { ok: false; problems: Problem<FinishProblemCode>[] };

function target(card: Card): FileTarget | null {
  if (card.dueDate !== null) return { date: card.dueDate };
  if (card.tabId !== null) return { tabId: card.tabId };
  return null;
}

/**
 * - Daily cards are active from today and need no tab (they show every day).
 * - Recurring cards need a valid repeat schedule; their date comes from it.
 * - One-time cards need a tab or a date.
 * - Ideas go to Someday unless they have a tab.
 * - Projects need a tab or a date for now: the suggestion from their first subtask's tab
 *   arrives with subtasks in Phase 6.
 */
export function fileNewCard(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): FileNewResult {
  const finished = finishCard(card, kind, ctx.clock);
  const problems = finished.ok ? [] : [...finished.problems];
  if (kind === 'project' && target(card) === null) {
    problems.push(problem('tabOrDateRequired', 'tabId'));
  }
  if (!finished.ok || problems.length > 0) return { ok: false, problems };

  const done = finished.card;
  if (kind === 'daily' || kind === 'recurring') {
    return { ok: true, card: { ...done, filedOn: today } };
  }
  const where = target(done) ?? { tabId: 'someday' };
  return { ok: true, card: fileCard(done, where, today, settings, ctx) };
}
