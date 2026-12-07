/**
 * Completing, skipping and filing cards (WL 7.7, 8.4, 8.7; D-061). Each action returns the
 * updated card and any new completion records; nothing is mutated. A new record replaces
 * any earlier record for the same card and day (the store does that, D-091).
 */
import type { Card } from '../model/card';
import type { CardKind } from '../model/category';
import {
  createCompletion,
  type CompletionOutcome,
  type CompletionRecord,
} from '../model/completion';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { TabId } from '../model/tab';
import { nextOccurrence } from '../recurrence/occurrences';
import { addDays, maxDate } from '../tabs/dates';
import { isFrequencyTab } from '../tabs/broad';
import { dayOfMonthOf, nextDateWithDay } from '../tabs/classic';
import { DAY_TAB_IDS } from '../tabs/daysSeasons';
import { dateRangeForTab, type TabSettings } from '../tabs/engine';
import { backHome, isUnscheduled } from './frequency';
import { unpull } from './pull';

export interface ActionResult {
  card: Card;
  records: CompletionRecord[];
}

function record(card: Card, date: LocalDate, outcome: CompletionOutcome, ctx: ModelContext) {
  return createCompletion({ cardId: card.id, date, outcome, routineId: card.routineId }, ctx);
}

/**
 * The occurrence a moved recurring card still stands in for (D-091): the one skipped when it
 * was moved, as long as its next regular occurrence hasn't come yet. Null otherwise.
 */
export function pendingMove(card: Card, today: LocalDate): LocalDate | null {
  const from = card.movedFrom;
  if (from === null || !card.recurrence) return null;
  const next = nextOccurrence(card.recurrence, from);
  return next === null || today < next ? from : null;
}

/**
 * A recurring card's outcome is recorded on the occurrence it was for; it moves to the next
 * one. A moved card's outcome replaces the skip on the occurrence it was moved from, while
 * that is still pending (D-091), so done there turns that skip into a completion.
 */
function actOnRecurring(
  card: Card,
  today: LocalDate,
  outcome: CompletionOutcome,
  ctx: ModelContext,
): ActionResult {
  if (!card.recurrence) {
    // A Weekly or Monthly card with no schedule (D-173): back behind its tab.
    if (!isUnscheduled(card)) throw new Error(`Recurring card ${card.id} has no recurrence`);
    return { card: backHome(card, ctx), records: [record(card, today, outcome, ctx)] };
  }
  // A card pulled to an earlier day stands for the occurrence it was pulled from (D-102).
  const occurrence = card.pulledFrom ?? card.dueDate ?? today;
  const recordOn = pendingMove(card, today) ?? occurrence;
  const next = nextOccurrence(card.recurrence, maxDate(occurrence, today));
  const now = timestamp(ctx.clock);
  const updated: Card =
    next === null
      ? { ...card, status: 'done', doneAt: now, movedFrom: null, pulledFrom: null, updatedAt: now } // ended
      : { ...card, dueDate: next, movedFrom: null, pulledFrom: null, updatedAt: now };
  return { card: updated, records: [record(card, recordOn, outcome, ctx)] };
}

export function completeCard(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  ctx: ModelContext,
): ActionResult {
  if (kind === 'recurring') return actOnRecurring(card, today, 'completed', ctx);
  const records = [record(card, today, 'completed', ctx)];
  if (kind === 'daily') return { card, records };
  const now = timestamp(ctx.clock);
  return {
    card: { ...card, status: 'done', doneAt: now, needsReschedule: false, updatedAt: now },
    records,
  };
}

/**
 * Skips (WL 8.7): a daily card simply comes back tomorrow; a recurring card moves to its
 * next occurrence; a one-time card stays on Today until it gets a new tab or date. Ideas
 * and projects have no metrics and cannot be skipped.
 */
export function skipCard(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  ctx: ModelContext,
): ActionResult {
  if (kind === 'idea' || kind === 'project') throw new Error(`A ${kind} card cannot be skipped`);
  if (kind === 'recurring') {
    // Pulled to an earlier day (D-102): it just goes back to its usual day, with no skip.
    if (card.pulledFrom !== null) return { card: unpull(card, ctx), records: [] };
    return actOnRecurring(card, today, 'skipped', ctx);
  }
  const records = [record(card, today, 'skipped', ctx)];
  if (kind === 'daily') return { card, records };
  return {
    card: { ...card, needsReschedule: true, updatedAt: timestamp(ctx.clock) },
    records,
  };
}

export type FileTarget = { tabId: TabId } | { date: LocalDate };

/**
 * "Next week" as a place to file: the Next week tab; in Classic, which has none, the date
 * a week from today (D-172); in Daily / Weekly / Monthly, the Weekly tab (D-173).
 */
export function nextWeekTarget(today: LocalDate, settings: TabSettings): FileTarget {
  if (settings.mode === 'classic') return { date: addDays(today, 7) };
  return { tabId: settings.mode === 'broad' ? 'weekly' : 'nextWeek' };
}

/**
 * Puts a card behind a tab or on a date (also used to reschedule). A day tab means its date
 * in the coming week (in Classic, the next date with that day of the month; D-172); the
 * Archive tab archives the card. Records the filing day (D-062).
 */
export function fileCard(
  card: Card,
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): Card {
  const base: Card = {
    ...card,
    filedOn: today,
    movedFrom: null,
    pulledFrom: null,
    needsReschedule: false,
    reviewKeptOn: null,
    updatedAt: timestamp(ctx.clock),
  };
  if ('date' in target)
    return { ...base, status: activeStatus(card), dueDate: target.date, tabId: null };
  if (target.tabId === 'archive')
    return { ...base, status: 'archived', tabId: 'archive', dueDate: null };
  // Daily / Weekly / Monthly (D-173): Daily means today; a repeating card with a schedule
  // keeps its day when moved between Weekly and Monthly.
  if (settings.mode === 'broad' && target.tabId === 'daily') {
    return { ...base, status: activeStatus(card), dueDate: today, tabId: null };
  }
  if (card.recurrence && isFrequencyTab(target.tabId)) {
    const dueDate = card.dueDate ?? nextOccurrence(card.recurrence, today, { inclusive: true });
    return { ...base, status: activeStatus(card), dueDate, tabId: target.tabId };
  }
  const dayOfMonth = settings.mode === 'classic' ? dayOfMonthOf(target.tabId) : null;
  if (dayOfMonth !== null) {
    const dueDate = nextDateWithDay(today, dayOfMonth);
    return { ...base, status: activeStatus(card), dueDate, tabId: null };
  }
  if ((DAY_TAB_IDS as readonly string[]).includes(target.tabId)) {
    const range = dateRangeForTab(target.tabId, today, settings);
    if (range) return { ...base, status: activeStatus(card), dueDate: range.start, tabId: null };
  }
  return { ...base, status: activeStatus(card), tabId: target.tabId, dueDate: null };
}

function activeStatus(card: Card): Card['status'] {
  return card.status === 'archived' || card.status === 'draft' ? 'active' : card.status;
}
