/**
 * The Today view (WL 8.1, 8.4, 8.5; part 3.4): which cards are on the table, in what order,
 * where completed cards left a gap, and skipping a one-time card straight to a new place.
 */
import { cardProblems, upgradeCard, type Card } from '../model/card';
import { kindOf, type CardKind, type Category } from '../model/category';
import type { CompletionRecord } from '../model/completion';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { Tab } from '../model/tab';
import { nextOccurrence } from '../recurrence/occurrences';
import { backHome, isUnscheduled } from './frequency';
import { pullCard, unpull } from './pull';
import { isFrequencyTab, type FrequencyTabId } from '../tabs/broad';
import { tabLayout, type TabSettings } from '../tabs/engine';
import { fileCard, pendingMove, skipCard, type ActionResult, type FileTarget } from './actions';
import { placeCard } from './placement';
import { compareSpots, remembersSpot, spotOnTable, type TableSpot } from './dayParts';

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

/**
 * Where something sits on the table: in its area and at its place (D-182), then by kind,
 * then oldest first, then by id. Without a spot (in a folder), only the rest counts.
 */
export interface TableOrder {
  spot?: TableSpot;
  kind: CardKind | undefined;
  createdAt: string;
  id: string;
}

/**
 * Table order: area and place (D-182), then kind, then age; for cards and for routines (as
 * daily cards, part 5.2). Cards with no place yet lie at the end of their area by kind.
 */
export function compareTableOrder(a: TableOrder, b: TableOrder): number {
  const rank = (x: TableOrder) => KIND_ORDER[x.kind ?? 'idea'];
  return (
    (a.spot && b.spot ? compareSpots(a.spot, b.spot) : 0) ||
    rank(a) - rank(b) ||
    (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0) ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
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

/** Where a card lies on the table and how it sorts there (D-182). */
export function cardTableOrder(
  card: Card,
  categories: readonly Category[],
  placedToday: Readonly<Record<string, TableSpot>> = {},
): TableOrder {
  const kind = kindOf(card.categoryId, categories);
  return {
    spot: spotOnTable(card, remembersSpot(kind), placedToday),
    kind,
    createdAt: card.createdAt,
    id: card.id,
  };
}

/**
 * The slots on the table: the cards to do, with each gap where its card used to be, by
 * area and place (D-182). `placedToday`: the table's moves for today (`TodayTable.placed`).
 */
export function tableSlots(
  onTable: readonly Card[],
  gapCards: readonly Card[],
  categories: readonly Category[],
  placedToday: Readonly<Record<string, TableSpot>> = {},
): TableSlot[] {
  const showing = new Set(onTable.map((c) => c.id));
  const slots = [
    ...onTable.map((card) => ({ card, gap: false })),
    ...gapCards.filter((c) => !showing.has(c.id)).map((card) => ({ card, gap: true })),
  ];
  return slots
    .map((slot) => ({ slot, order: cardTableOrder(slot.card, categories, placedToday) }))
    .sort((a, b) => compareTableOrder(a.order, b.order))
    .map(({ slot }) => slot);
}

/**
 * A card that left the table today, with what is needed to put it back later from the
 * Finished today sheet (D-100), after the Undo toast has gone.
 */
export interface FinishedCard {
  /** The card as it was on the table before it was completed, skipped or moved. */
  before: Card;
  /** The records that added. */
  added: CompletionRecord[];
  /** Earlier records for the same card and day that it replaced (D-091). */
  replaced: CompletionRecord[];
}

/**
 * What happened on the table today: the cards completed from it (the pile, oldest first),
 * the ones whose slot is still left empty, and the ones skipped or moved off it (the
 * skipped pile, oldest first, D-100). A new day starts a clean table.
 */
export interface TodayTable {
  date: LocalDate;
  gaps: string[];
  done: string[];
  skipped: string[];
  /** By card id: how to put each finished card back (D-100). */
  finished: Record<string, FinishedCard>;
  /**
   * By card or routine id: where the user moved it today (D-182). Cards that don't
   * remember their spot (one-time, idea, project) keep a move here, for the day only.
   */
  placed: Record<string, TableSpot>;
}

export function emptyTable(date: LocalDate): TodayTable {
  return { date, gaps: [], done: [], skipped: [], finished: {}, placed: {} };
}

/**
 * The stored table if it is today's, otherwise a clean one. A table stored before D-100
 * gets an empty skipped pile; its completed cards can't be put back.
 */
/**
 * The stored table if it is for today, else a clean one. The stored table is not touched by
 * the schema migrations, so a table saved by an older version earlier the same day is
 * brought up to date here: Put back copies get the card fields added since, and copies that
 * can't be read are dropped (their cards stay on the piles, without Put back).
 */
export function tableFor(stored: TodayTable | null, today: LocalDate): TodayTable {
  if (stored?.date !== today) return emptyTable(today);
  // Saved before the areas on Today (D-182): nothing moved yet.
  const placed = isRecord(stored.placed) ? stored.placed : {};
  if (!Array.isArray(stored.skipped) || typeof stored.finished !== 'object') {
    return { ...stored, skipped: [], finished: {}, placed };
  }
  if (placed !== stored.placed) return tableFor({ ...stored, placed }, today);
  let changed = false;
  const finished: Record<string, FinishedCard> = {};
  for (const [id, entry] of Object.entries(stored.finished)) {
    const before = readableCopy(entry);
    if (before === null) {
      changed = true;
      continue;
    }
    if (before !== entry.before) changed = true;
    finished[id] = before === entry.before ? entry : { ...entry, before };
  }
  return changed ? { ...stored, finished } : stored;
}

function isRecord(value: unknown): value is Record<string, TableSpot> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readableCopy(entry: FinishedCard | null | undefined): Card | null {
  if (typeof entry !== 'object' || entry === null) return null;
  const before = upgradeCard(entry.before);
  if (before === null || !Array.isArray(before.details) || !Array.isArray(before.pauses)) {
    return null;
  }
  return cardProblems(before).length === 0 ? before : null;
}

const including = (ids: readonly string[], id: string) =>
  ids.includes(id) ? [...ids] : [...ids, id];

const withFinished = (table: TodayTable, cardId: string, finished: FinishedCard | undefined) => {
  if (!finished) return { ...table.finished };
  return { ...table.finished, [cardId]: finished };
};

/** A card was completed from the table; it leaves a gap unless the user chose otherwise. */
export function tableAfterComplete(
  table: TodayTable,
  cardId: string,
  leaveGap: boolean,
  finished?: FinishedCard,
): TodayTable {
  return {
    ...table,
    gaps: leaveGap ? including(table.gaps, cardId) : [...table.gaps],
    done: including(table.done, cardId),
    skipped: table.skipped.filter((id) => id !== cardId),
    finished: withFinished(table, cardId, finished),
  };
}

/** A card was skipped or moved off the table: it goes on the skipped pile (D-100). */
export function tableAfterSkip(
  table: TodayTable,
  cardId: string,
  finished?: FinishedCard,
): TodayTable {
  return {
    ...table,
    gaps: table.gaps.filter((id) => id !== cardId),
    done: table.done.filter((id) => id !== cardId),
    skipped: including(table.skipped, cardId),
    finished: withFinished(table, cardId, finished),
  };
}

/** Undo: the card comes back to its slot and off its pile. */
export function tableAfterUndo(table: TodayTable, cardId: string): TodayTable {
  const finished = Object.fromEntries(
    Object.entries(table.finished).filter(([id]) => id !== cardId),
  );
  return {
    ...table,
    gaps: table.gaps.filter((id) => id !== cardId),
    done: table.done.filter((id) => id !== cardId),
    skipped: table.skipped.filter((id) => id !== cardId),
    finished,
  };
}

/** Condense: the cards close up; the piles stay. */
export function condenseTable(table: TodayTable): TodayTable {
  return { ...table, gaps: [], done: [...table.done], skipped: [...table.skipped] };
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

/**
 * The folders in the slide-out menu when a card is dragged off the Today table (D-083), in
 * time order: the other six day tabs from tomorrow, Next week, This month, then the later
 * tabs by date, then tabs without dates (Someday; seasons when month tabs are on). Today's
 * tab and Archive are left out. Recurring cards need a date, so they only get tabs with
 * dates. In Classic, the order is the coming days, then the months; a day tab with no date
 * this time round (31 in April) is left out (D-172).
 */
export function menuTabs(kind: CardKind, today: LocalDate, settings: TabSettings): Tab[] {
  const layout = tabLayout(today, settings);
  const todayTab = layout.tabFor(today);
  const start = (tab: Tab) => layout.ranges.get(tab.id)?.start ?? null;
  const emptyDay = (t: Tab) =>
    settings.mode === 'classic' && t.colorId === 'day' && !layout.ranges.get(t.id);
  // Daily / Weekly / Monthly (D-173): a repeating card goes behind Weekly or Monthly only.
  const notForRepeating = (t: Tab) =>
    settings.mode === 'broad' && kind === 'recurring' && !isFrequencyTab(t.id);
  const candidates = layout.tabs.filter(
    (t) => t.id !== todayTab && t.id !== 'archive' && !emptyDay(t) && !notForRepeating(t),
  );
  const dated = candidates
    .filter((t) => start(t) !== null)
    .sort((a, b) => ((start(a) ?? '') < (start(b) ?? '') ? -1 : 1));
  if (kind === 'recurring') return dated;
  const undated = candidates.filter((t) => start(t) === null).sort((a, b) => a.order - b.order);
  return [...dated, ...undated];
}

/** The menu always offers the other six days, Next week and This month (D-083). */
export const MENU_ALWAYS = 8;

export interface MenuFolders {
  /** The folders in the scrolling list, in order. */
  folders: Tab[];
  /** A folder pinned below the list, always in view: Someday (D-115, D-160). */
  pinned: Tab | null;
}

/**
 * The folders the menu shows, given how many fit in its list (`fits`, from the screen):
 * never fewer than `MENU_ALWAYS`. Someday, when offered, is pinned below the list for every
 * card, so it is always in view without scrolling (D-115, D-160); it is then left out of
 * the list.
 */
export function menuFolders(
  tabs: readonly Tab[],
  fits: number,
  /** How many folders always show (one more for a subtask, which also offers today). */
  always = MENU_ALWAYS,
): MenuFolders {
  const someday = tabs.find((t) => t.id === 'someday') ?? null;
  const listed = someday ? tabs.filter((t) => t !== someday) : tabs;
  const count = Math.min(listed.length, Math.max(always, fits));
  return { folders: listed.slice(0, count), pinned: someday };
}

/**
 * Dragging a card off the Today table onto a folder (D-083). It counts as a skip for
 * today, by type:
 * - daily: skipped today only; it is back tomorrow wherever it was dropped;
 * - recurring: the occurrence is skipped and moves to the folder's first day (or the date);
 *   the schedule carries on from there. Moved to before its next regular occurrence, the
 *   skip is only for now: done on the new day, it becomes a completion (D-091);
 * - one-time: skipped and filed there (`rescheduleSkipped`);
 * - ideas and projects: moved there, with no skip (they have no metrics).
 * A card can't be moved to today or earlier.
 */
export function moveFromToday(
  card: Card,
  kind: CardKind,
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
  ctx: ModelContext,
): ActionResult {
  if (kind === 'daily') return skipCard(card, kind, today, ctx);
  if (kind === 'oneTime') return rescheduleSkipped(card, kind, target, today, settings, ctx);
  const layout = tabLayout(today, settings);
  if ('date' in target ? target.date <= today : target.tabId === layout.tabFor(today)) {
    throw new RangeError('A card moved off Today must go to a later day or tab');
  }
  if (kind === 'recurring' && 'tabId' in target && isFrequencyTab(target.tabId)) {
    return backBehind(card, kind, target.tabId, today, ctx);
  }
  if (kind === 'recurring') {
    const date = 'date' in target ? target.date : layout.ranges.get(target.tabId)?.start;
    if (date === undefined)
      throw new RangeError(`Tab ${'tabId' in target ? target.tabId : ''} has no dates`);
    // Pulled to today (D-102): to an earlier day than its usual one, it is pulled there
    // instead; to its usual day, it goes back; later, its usual day's occurrence moves on.
    if (card.pulledFrom !== null) {
      if (date < card.pulledFrom) {
        return { card: pullCard(card, { date }, today, settings, ctx), records: [] };
      }
      const back = unpull(card, ctx);
      if (date === back.dueDate) return { card: back, records: [] };
      return moveFromToday(back, kind, { date }, today, settings, ctx);
    }
    // Moved again before its next regular day: still the same skipped occurrence (D-091).
    const occurrence = pendingMove(card, today) ?? card.dueDate ?? today;
    const skipped = skipCard({ ...card, dueDate: occurrence, movedFrom: null }, kind, today, ctx);
    return {
      card: {
        ...card,
        dueDate: date,
        tabId: null,
        movedFrom: movedFromFor(card, occurrence, date),
        updatedAt: timestamp(ctx.clock),
      },
      records: skipped.records,
    };
  }
  return { card: fileCard(card, target, today, settings, ctx), records: [] };
}

/**
 * A repeating card dragged off Today onto Weekly or Monthly (D-173). One the user pulled
 * there goes back with no skip: pulling it was a choice, and so is putting it back. One that
 * came on its scheduled day is skipped, as any card due today, and waits for its next day.
 */
function backBehind(
  card: Card,
  kind: CardKind,
  tabId: FrequencyTabId,
  today: LocalDate,
  ctx: ModelContext,
): ActionResult {
  const now = timestamp(ctx.clock);
  if (isUnscheduled(card)) return { card: { ...backHome(card, ctx), tabId }, records: [] };
  if (card.pulledFrom !== null) return { card: { ...unpull(card, ctx), tabId }, records: [] };
  const skipped = skipCard(card, kind, today, ctx);
  return { card: { ...skipped.card, tabId, updatedAt: now }, records: skipped.records };
}

/**
 * What a recurring card moved from `occurrence` to `date` remembers (D-091): the occurrence,
 * if `date` comes before the next regular one; otherwise nothing, and the skip stands.
 */
export function movedFromFor(card: Card, occurrence: LocalDate, date: LocalDate): LocalDate | null {
  if (!card.recurrence) return null;
  const next = nextOccurrence(card.recurrence, occurrence);
  return next === null || date < next ? occurrence : null;
}
