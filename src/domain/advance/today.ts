/**
 * The Today view (WL 8.1, 8.4, 8.5; part 3.4): which cards are on the table, in what order,
 * where completed cards left a gap, and skipping a one-time card straight to a new place.
 */
import type { Card } from '../model/card';
import { kindOf, type CardKind, type Category } from '../model/category';
import type { CompletionRecord } from '../model/completion';
import type { ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import { tabLayout, type TabSettings } from '../tabs/engine';
import { fileCard, skipCard, type ActionResult, type FileTarget } from './actions';
import { placeCard } from './placement';

/** Cards on the table go daily first, then recurring, one-time, project and idea cards. */
const KIND_ORDER: Record<CardKind, number> = {
  daily: 0,
  recurring: 1,
  oneTime: 2,
  project: 3,
  idea: 4,
};

export interface TodayInput {
  cards: readonly Card[];
  categories: readonly Category[];
  /** Records dated today (a daily card with one is finished for the day). */
  records: readonly CompletionRecord[];
  today: LocalDate;
  settings: TabSettings;
}

function compareOnTable(categories: readonly Category[]) {
  const rank = (card: Card) => KIND_ORDER[kindOf(card.categoryId, categories) ?? 'idea'];
  return (a: Card, b: Card) =>
    rank(a) - rank(b) ||
    (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * The cards still to do today, in table order: everything behind today's tab (daily
 * cards, cards dated today or earlier, cards filed behind today's day tab, one-time cards
 * waiting for a new date), except daily cards already completed or skipped today.
 */
export function todayCards({ cards, categories, records, today, settings }: TodayInput): Card[] {
  const layout = tabLayout(today, settings);
  const todayTab = layout.tabFor(today);
  const answered = new Set(records.filter((r) => r.date === today).map((r) => r.cardId));
  return cards
    .filter((card) => {
      const kind = kindOf(card.categoryId, categories);
      if (kind === undefined) return false;
      if (kind === 'daily' && answered.has(card.id)) return false;
      return placeCard(card, kind, today, layout) === todayTab;
    })
    .sort(compareOnTable(categories));
}

export interface TableSlot {
  card: Card;
  /** An empty slot where this card was before it was completed (WL 8.5). */
  gap: boolean;
}

/** The slots on the table: the cards to do, with each gap where its card used to be. */
export function tableSlots(
  onTable: readonly Card[],
  gapCards: readonly Card[],
  categories: readonly Category[],
): TableSlot[] {
  const showing = new Set(onTable.map((c) => c.id));
  const slots = [
    ...onTable.map((card) => ({ card, gap: false })),
    ...gapCards.filter((c) => !showing.has(c.id)).map((card) => ({ card, gap: true })),
  ];
  const compare = compareOnTable(categories);
  return slots.sort((a, b) => compare(a.card, b.card));
}

/**
 * What happened on the table today: the cards completed from it (the pile, oldest first)
 * and the ones whose slot is still left empty. A new day starts a clean table.
 */
export interface TodayTable {
  date: LocalDate;
  gaps: string[];
  done: string[];
}

export function emptyTable(date: LocalDate): TodayTable {
  return { date, gaps: [], done: [] };
}

/** The stored table if it is today's, otherwise a clean one. */
export function tableFor(stored: TodayTable | null, today: LocalDate): TodayTable {
  return stored?.date === today ? stored : emptyTable(today);
}

const including = (ids: readonly string[], id: string) =>
  ids.includes(id) ? [...ids] : [...ids, id];

/** A card was completed from the table; it leaves a gap unless the user chose otherwise. */
export function tableAfterComplete(
  table: TodayTable,
  cardId: string,
  leaveGap: boolean,
): TodayTable {
  return {
    date: table.date,
    gaps: leaveGap ? including(table.gaps, cardId) : [...table.gaps],
    done: including(table.done, cardId),
  };
}

/** Undo: the card comes back to its slot and off the pile. */
export function tableAfterUndo(table: TodayTable, cardId: string): TodayTable {
  return {
    date: table.date,
    gaps: table.gaps.filter((id) => id !== cardId),
    done: table.done.filter((id) => id !== cardId),
  };
}

/** Condense: the cards close up; the pile of completed cards stays. */
export function condenseTable(table: TodayTable): TodayTable {
  return { date: table.date, gaps: [], done: [...table.done] };
}

/**
 * Skipping a one-time card files it somewhere else at once (D-081): a skip is recorded
 * for today and the card goes on the new date or behind the new tab. It can't go back on
 * today (or earlier); that would not be a skip.
 */
export function rescheduleSkipped(
  card: Card,
  kind: CardKind,
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
  ctx: ModelContext,
): ActionResult {
  if (kind !== 'oneTime') throw new Error(`Only one-time cards are rescheduled when skipped`);
  const todayTab = tabLayout(today, settings).tabFor(today);
  if ('date' in target ? target.date <= today : target.tabId === todayTab) {
    throw new RangeError('A skipped card must go to a later day or tab');
  }
  const skipped = skipCard(card, kind, today, ctx);
  return { card: fileCard(skipped.card, target, today, settings, ctx), records: skipped.records };
}
