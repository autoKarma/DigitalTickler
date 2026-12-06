/**
 * The "hard to start" question (WL 8.10; part 9.3, D-170). After a one-time or recurring
 * card's third skip since it was last done (or since the question was last asked), the app
 * asks: "This task looks hard to start. Want to break it into smaller tasks?" Skips from a
 * tap and from a weekly review count the same (the user, 9.3).
 */
import { checklistItem, createCard, type Card } from '../model/card';
import type { CardKind } from '../model/category';
import type { CompletionRecord } from '../model/completion';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { TabSettings } from '../tabs/engine';
import { fileCard, nextWeekTarget } from './actions';

/**
 * The card's skips since it was last done or last asked about reach `afterSkips` (from
 * Settings, 3 by default; part 9.4, D-171). Only active
 * one-time and recurring cards that aren't a project's subtasks are asked about. Records
 * are compared by when they were made, so a skip caught up later still counts.
 */
export function looksHardToStart(
  card: Card,
  kind: CardKind | undefined,
  records: readonly CompletionRecord[],
  afterSkips: number,
): boolean {
  if (kind !== 'oneTime' && kind !== 'recurring') return false;
  if (card.status !== 'active' || card.projectId !== null) return false;
  const own = records.filter((r) => r.cardId === card.id);
  let since = card.nudgedAt ?? '';
  for (const r of own) {
    if (r.outcome === 'completed' && r.recordedAt > since) since = r.recordedAt;
  }
  const skips = own.filter((r) => r.outcome === 'skipped' && r.recordedAt > since).length;
  return skips >= afterSkips;
}

/** The question was asked about the card now: earlier skips no longer count. */
export function askedHardToStart(card: Card, ctx: Pick<ModelContext, 'clock'>): Card {
  const now = timestamp(ctx.clock);
  return { ...card, nudgedAt: now, updatedAt: now };
}

export interface StepsResult {
  /** The card broken up: a one-time card is finished; a repeating card is unchanged. */
  original: Card;
  /** A one-time card per step, in order, all behind Next week. */
  steps: Card[];
}

/**
 * "Yes, make it a series of tasks" (D-170): a one-time card per step, each filed behind
 * Next week with no date, so the user decides when to start. They keep the card's color and
 * zone. A one-time card is then finished (with no completion record, so its metrics don't
 * count it as done); a repeating card keeps repeating.
 */
export function breakIntoSteps(
  card: Card,
  kind: CardKind,
  steps: readonly string[],
  today: LocalDate,
  settings: TabSettings,
  ctx: ModelContext,
): StepsResult {
  const titles = steps.map((s) => s.trim()).filter((s) => s.length > 0);
  if (titles.length === 0) return { original: card, steps: [] };
  const made = titles.map((title) =>
    fileCard(
      createCard(
        { categoryId: 'oneTime', title, status: 'active', color: card.color, zoneId: card.zoneId },
        ctx,
      ),
      nextWeekTarget(today, settings),
      today,
      settings,
      ctx,
    ),
  );
  if (kind === 'recurring') return { original: card, steps: made };
  const now = timestamp(ctx.clock);
  return { original: { ...card, status: 'done', doneAt: now, updatedAt: now }, steps: made };
}

/**
 * "Yes, make it a project" (D-170): the card as a project, for the editor to open unsaved.
 * It has no repeat any more, and an empty checklist line is ready for the first step.
 */
export function projectDraft(card: Card, ctx: Pick<ModelContext, 'newId'>): Card {
  return {
    ...card,
    categoryId: 'project',
    recurrence: null,
    details: [...card.details, checklistItem('', ctx)],
  };
}
