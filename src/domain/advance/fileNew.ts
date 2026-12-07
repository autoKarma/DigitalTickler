/**
 * Filing a card from the card editor (WL 7.7–7.8; parts 3.2–3.3): pressing File, dropping
 * the card on a tab, and saving changes made with the pencil.
 */
import {
  finishCard,
  finishProblems,
  type Card,
  type CardKind,
  type FinishProblemCode,
  type LocalDate,
  type ModelContext,
  type Problem,
  type TabId,
} from '../model';
import { cleanDetails, touch } from '../model/card';
import { problem } from '../model/problem';
import { nextOccurrence } from '../recurrence/occurrences';
import { isFrequencyTab, tabForDate, type TabSettings } from '../tabs';
import { fileCard, type FileTarget } from './actions';
import { activePause, endPause } from './pause';

export type FileNewResult =
  { ok: true; card: Card } | { ok: false; problems: Problem<FinishProblemCode>[] };

function target(card: Card): FileTarget | null {
  if (card.dueDate !== null) return { date: card.dueDate };
  if (card.tabId !== null) return { tabId: card.tabId };
  return null;
}

/**
 * Clears what doesn't belong to the type (left over after switching types while writing).
 * A paused daily or recurring card keeps where it waits (D-136).
 */
function forKind(card: Card, kind: CardKind, today: LocalDate): Card {
  if ((kind === 'daily' || kind === 'recurring') && activePause(card, today)) {
    return kind === 'daily' ? { ...card, recurrence: null } : card;
  }
  if (kind === 'daily') return { ...card, recurrence: null, dueDate: null, tabId: null };
  // Behind Weekly or Monthly, a repeating card keeps its tab: its home (D-173).
  if (kind === 'recurring') return isFrequencyTab(card.tabId) ? card : { ...card, tabId: null };
  return { ...card, recurrence: null };
}

/** Puts a finished card in the box: on its date, behind its tab, or in its type's default. */
function place(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): FileNewResult {
  // Filed again (a new type or schedule): a pause ends today (D-136).
  if (kind === 'daily') {
    return {
      ok: true,
      card: { ...endPause(card, today), dueDate: null, tabId: null, filedOn: today },
    };
  }
  if (kind === 'recurring' && isFrequencyTab(card.tabId)) {
    // A Weekly or Monthly card (D-173): behind its tab, on its next day if it has a schedule.
    const first = card.recurrence && nextOccurrence(card.recurrence, today, { inclusive: true });
    return {
      ok: true,
      card: { ...endPause(card, today), dueDate: first ?? null, filedOn: today },
    };
  }
  if (kind === 'recurring') {
    // Checked by finishProblems: a recurring card always has a valid rule here.
    const first = card.recurrence && nextOccurrence(card.recurrence, today, { inclusive: true });
    if (!first) return { ok: false, problems: [problem('invalidRecurrence', 'recurrence')] };
    return {
      ok: true,
      card: { ...endPause(card, today), dueDate: first, tabId: null, filedOn: today },
    };
  }
  const where = target(card) ?? { tabId: 'someday' };
  return { ok: true, card: fileCard(card, where, today, settings, ctx) };
}

/**
 * Pressing File:
 * - Daily cards are active from today and need no tab (they show every day).
 * - Recurring cards need a valid repeat schedule; they are dated with its first
 *   occurrence on or after today.
 * - One-time cards need a tab or a date.
 * - Ideas and projects go to Someday unless they have a tab or a date. A project needs no
 *   subtasks; they can be added at any time later (D-077).
 */
export function fileNewCard(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): FileNewResult {
  const finished = finishCard(forKind(card, kind, today), kind, ctx.clock);
  if (!finished.ok) return { ok: false, problems: finished.problems };
  return place(finished.card, kind, today, settings, ctx);
}

/**
 * Dropping a card on a tab files it there at once (D-078): a day tab fills in that day's
 * date; any other tab files the card with no date.
 */
export function fileNewCardIn(
  card: Card,
  kind: CardKind,
  tabId: TabId,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): FileNewResult {
  return fileNewCard({ ...card, tabId, dueDate: null }, kind, today, settings, ctx);
}

/** The tab File would put the card in right now, or null if it has nowhere to go yet. */
export function filingPreview(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  settings: TabSettings,
): TabId | null {
  if (kind === 'recurring' && isFrequencyTab(card.tabId)) return card.tabId;
  if (kind === 'daily' || kind === 'recurring') return null;
  if (card.dueDate !== null) return tabForDate(card.dueDate, today, settings);
  if (card.tabId !== null) return card.tabId;
  return kind === 'oneTime' ? null : 'someday';
}

const samePlace = (a: Card, b: Card) =>
  a.categoryId === b.categoryId &&
  a.dueDate === b.dueDate &&
  a.tabId === b.tabId &&
  JSON.stringify(a.recurrence) === JSON.stringify(b.recurrence);

/**
 * Saving a finished card after editing it (the pencil, WL 7.8). It stays where it was
 * unless its type, date, tab or schedule changed; then it is filed again.
 */
export function saveCardEdits(
  before: Card,
  after: Card,
  kind: CardKind,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): FileNewResult {
  const edited = forKind(after, kind, today);
  const problems = finishProblems(edited, kind);
  if (problems.length > 0) return { ok: false, problems };
  const tidy = touch(
    { ...edited, title: edited.title.trim(), details: cleanDetails(edited.details) },
    ctx.clock,
  );
  if (samePlace(before, tidy)) return { ok: true, card: tidy };
  // Filed again: a temporary skip from an earlier move now stands (D-091).
  return place({ ...tidy, movedFrom: null, pulledFrom: null }, kind, today, settings, ctx);
}
