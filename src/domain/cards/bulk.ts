/**
 * Bulk actions on the Cards page (part 7.2b, WL 7.10, D-135): what Move, Archive, Restore
 * and Change type do to each card of a selection. Each function looks at one card; the
 * store runs it over the selection. Pure: no clock but the injected one.
 */
import { fileCard, type FileTarget } from '../advance/actions';
import { activePause, endPause, pauseCard, pauseDate } from '../advance/pause';
import { saveCardEditsInRoutine, moveToRoutine, type RoutineFileResult } from '../advance/routines';
import { scheduleSubtask } from '../advance/subtasks';
import type { Card } from '../model/card';
import { kindOf, type CardKind, type Category, type CategoryId } from '../model/category';
import { timestamp, type ModelContext } from '../model/ids';
import { withMetricsOverride } from '../model/metrics';
import { isHexColor } from '../model/problem';
import { kindHasMetrics } from '../metrics/cardMetrics';
import type { LocalDate } from '../model/localDate';
import type { RecurrenceRule } from '../model/recurrence';
import type { Routine } from '../model/routine';
import { nextOccurrence } from '../recurrence/occurrences';
import type { TabSettings } from '../tabs/engine';

/** Why Move left a card where it was. */
export type LeftOut =
  /** A daily or recurring card the user chose not to pause (D-136), or moved to today. */
  | 'repeating'
  /** A draft with no title can't be filed. */
  | 'untitled';

export type BulkMove = { card: Card } | { left: LeftOut };

const isRepeating = (kind: CardKind) => kind === 'daily' || kind === 'recurring';

/** Back in the box: a done card is to do again (an archived or draft one `fileCard` handles). */
const reopened = (card: Card, before: Card): Card =>
  before.status === 'done' ? { ...card, status: 'active', doneAt: null } : card;

/**
 * A daily or recurring card moved to `target` would be paused (D-136): it isn't paused yet,
 * and the target is a later day or an undated folder (not today, and not the Archive). These
 * are the cards the Move pop-up asks about.
 */
export function wouldPause(
  card: Card,
  kind: CardKind,
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
): boolean {
  if (!isRepeating(kind) || activePause(card, today)) return false;
  if ('tabId' in target && target.tabId === 'archive') return false;
  const date = pauseDate(target, today, settings);
  return date === null || date > today;
}

/**
 * Move: one-time cards, ideas and projects go to the folder or date picked; done, archived
 * and titled draft cards go back in the box there, active again (D-135). A subtask card of a
 * project still being written stays a draft, as when it is scheduled from the project.
 * Daily and recurring cards: one already paused is paused till the new day (or resumes on
 * today); another is paused only if `pause` says so (the pop-up's answer), otherwise left.
 */
export function moveForBulk(
  card: Card,
  kind: CardKind,
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
  pause = false,
): BulkMove {
  if (isRepeating(kind)) {
    const archive = 'tabId' in target && target.tabId === 'archive';
    const go =
      archive ||
      activePause(card, today) !== null ||
      (pause && wouldPause(card, kind, target, today, settings));
    return go
      ? { card: pauseCard(card, kind, target, today, settings, ctx) }
      : { left: 'repeating' };
  }
  if (
    card.status === 'draft' &&
    card.projectId !== null &&
    !('tabId' in target && target.tabId === 'archive')
  ) {
    return { card: scheduleSubtask(card, target, today, settings, ctx) };
  }
  if (card.status === 'draft' && card.title.trim() === '') return { left: 'untitled' };
  return { card: reopened(fileCard(card, target, today, settings, ctx), card) };
}

/** Archive: behind the Archive tab, whatever the card is. Null if it is already there. */
export function archiveForBulk(
  card: Card,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): Card | null {
  if (card.status === 'archived') return null;
  return fileCard(card, { tabId: 'archive' }, today, settings, ctx);
}

/**
 * Restore: an archived card goes where its type normally goes (D-135). Daily: every day from
 * today. Recurring: its next date (null if its schedule has ended). A subtask card: with its
 * project again. Others: Someday. Null for a card that isn't archived.
 */
export function restoreForBulk(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): Card | null {
  if (card.status !== 'archived') return null;
  const base: Card = {
    ...endPause(card, today),
    status: 'active',
    doneAt: null,
    filedOn: today,
    movedFrom: null,
    pulledFrom: null,
    needsReschedule: false,
    reviewKeptOn: null,
    updatedAt: timestamp(ctx.clock),
  };
  if (kind === 'daily') return { ...base, tabId: null, dueDate: null };
  if (kind === 'recurring') {
    const next = card.recurrence && nextOccurrence(card.recurrence, today, { inclusive: true });
    return next ? { ...base, tabId: null, dueDate: next } : null;
  }
  if (card.projectId !== null) return { ...base, tabId: null, dueDate: null };
  return fileCard(base, { tabId: 'someday' }, today, settings, ctx);
}

/** The card has a schedule of its own (a recurring rule), which a new one would replace. */
export function hasSchedule(card: Card): boolean {
  return card.recurrence !== null;
}

/** The selected cards whose schedule a new frequency would replace (the D-135 pop-up). */
export function scheduleConflicts(cards: readonly Card[]): Card[] {
  return cards.filter(hasSchedule);
}

export interface RetypeInput {
  card: Card;
  categoryId: CategoryId;
  categories: readonly Category[];
  /** To a recurring type: the new rule, or null to keep the card's own (Keep, D-135). */
  rule: RecurrenceRule | null;
  routines: readonly Routine[];
  today: LocalDate;
  settings: TabSettings;
  ctx: ModelContext;
}

/**
 * Change type. A card in the box is saved as if edited (the pencil): it is filed again for
 * its new type (daily: every day; recurring: its rule's first date; a recurring card made
 * one-time stays on its date; a daily one goes behind Someday), and leaves its routine unless it stays daily. Drafts, done
 * and archived cards just change type and stay where they are. Null when the card already
 * has the type and keeps its schedule.
 */
export function retypeForBulk({
  card,
  categoryId,
  categories,
  rule,
  routines,
  today,
  settings,
  ctx,
}: RetypeInput): RoutineFileResult | null {
  const kind = kindOf(categoryId, categories);
  if (kind === undefined) throw new RangeError(`No category ${categoryId}`);
  const recurrence = kind === 'recurring' ? (rule ?? card.recurrence) : null;
  if (card.categoryId === categoryId && (kind !== 'recurring' || rule === null)) return null;
  // A card with no date or folder (a daily card) made one-time goes behind Someday.
  const unplaced = card.dueDate === null && card.tabId === null && card.projectId === null;
  const after: Card = {
    ...card,
    categoryId,
    recurrence,
    ...(kind === 'oneTime' && unplaced && { tabId: 'someday' }),
  };
  if (card.status === 'active') {
    return saveCardEditsInRoutine(card, after, kind, 'keep', routines, today, settings, ctx);
  }
  const aside: Card = { ...after, updatedAt: timestamp(ctx.clock) };
  const move = moveToRoutine(aside, kind === 'daily' ? keep(card, routines) : null, routines, ctx);
  return { ok: true, card: move.card, move };
}

const keep = (card: Card, routines: readonly Routine[]) =>
  card.routineId !== null && routines.some((r) => r.id === card.routineId)
    ? { routineId: card.routineId }
    : null;

/**
 * Color (part 7.2d, D-141): the card's own paper color, or its type's color again (null).
 * Null when the card already has that color.
 */
export function colorForBulk(
  card: Card,
  color: string | null,
  ctx: Pick<ModelContext, 'clock'>,
): Card | null {
  if (color !== null && !isHexColor(color)) throw new RangeError(`Not a color: ${String(color)}`);
  const next = color?.toLowerCase() ?? null;
  if (card.color === next) return null;
  return { ...card, color: next, updatedAt: timestamp(ctx.clock) };
}

/** Metrics: on or off for these cards, or as in Settings (their own switch taken away). */
export type MetricsChoice = 'on' | 'off' | 'settings';

/**
 * Metrics on, off or as in Settings (part 7.2d, D-141). Only the card's own switch changes;
 * its other metrics overrides stay. `noMetrics`: an idea or project, which has none;
 * `unchanged`: the card is already set that way.
 */
export function metricsForBulk(
  card: Card,
  kind: CardKind,
  choice: MetricsChoice,
  ctx: Pick<ModelContext, 'clock'>,
): Card | 'noMetrics' | 'unchanged' {
  if (!kindHasMetrics(kind)) return 'noMetrics';
  const enabled = choice === 'settings' ? undefined : choice === 'on';
  if (card.metrics?.enabled === enabled) return 'unchanged';
  return {
    ...card,
    metrics: withMetricsOverride(card.metrics, 'enabled', enabled),
    updatedAt: timestamp(ctx.clock),
  };
}
