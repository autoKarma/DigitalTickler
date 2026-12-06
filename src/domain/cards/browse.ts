/**
 * Browsing every card (part 7.2a, WL 7.10): where each card is, whatever its status, and
 * the search, filters and sort of the Cards page. Pure: cards and a query in, rows out.
 */
import { activePause } from '../advance/pause';
import { placeCard } from '../advance/placement';
import type { Card, CardStatus } from '../model/card';
import {
  CARD_KINDS,
  kindOf,
  type CardKind,
  type Category,
  type CategoryId,
} from '../model/category';
import type { LocalDate } from '../model/localDate';
import type { TabId } from '../model/tab';
import { maxDate } from '../tabs/dates';
import { tabLayout, type TabLayout, type TabSettings } from '../tabs/engine';

/** Where a card is, for its row: the UI turns it into "Today", "Sat", "Dec 19", "Someday"… */
export type CardWhere =
  | { type: 'today' }
  | { type: 'daily' }
  /** Behind a tab: a day of this week, or an undated folder (Someday, a season…). */
  | { type: 'tab'; tabId: TabId }
  /** A date past this week's day tabs, in the folder `tabId`. */
  | { type: 'date'; date: LocalDate; tabId: TabId }
  | { type: 'archive' }
  | { type: 'done' }
  | { type: 'draft' };

export type DueFilter = 'any' | 'overdue' | 'today' | 'week' | 'none';
export type CardSort = 'box' | 'title' | 'type' | 'newest' | 'updated';

export interface CardQuery {
  search: string;
  /** Empty: every type. */
  categoryIds: readonly CategoryId[];
  /** Empty: every folder. */
  tabIds: readonly TabId[];
  /** Never empty in the UI; the cards in the box by default. */
  statuses: readonly CardStatus[];
  due: DueFilter;
  /** Null: any. */
  routineId: string | null;
  projectId: string | null;
  /** Null: any. Part 8.3: the cards of one zone. */
  zoneId: string | null;
  sort: CardSort;
}

export const DEFAULT_QUERY: CardQuery = {
  search: '',
  categoryIds: [],
  tabIds: [],
  statuses: ['active'],
  due: 'any',
  routineId: null,
  projectId: null,
  zoneId: null,
  sort: 'box',
};

export interface CardRow {
  card: Card;
  kind: CardKind;
  /** The tab the box puts it behind (null when it isn't in the box). */
  tabId: TabId | null;
  where: CardWhere;
  /** A daily or recurring card that is paused (D-136, D-139). */
  paused: boolean;
}

export interface BrowseInput {
  cards: readonly Card[];
  categories: readonly Category[];
  today: LocalDate;
  settings: TabSettings;
  query: CardQuery;
}

/** A tab covering one day (a day of the week, a day of the month). */
function singleDay(layout: TabLayout, tabId: TabId): boolean {
  const range = layout.ranges.get(tabId);
  return range !== undefined && range !== null && range.end === range.start;
}

function whereIn(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  layout: TabLayout,
): { where: CardWhere; tabId: TabId | null } {
  if (card.status === 'draft') return { where: { type: 'draft' }, tabId: null };
  if (card.status === 'done') return { where: { type: 'done' }, tabId: null };
  if (card.status === 'archived') return { where: { type: 'archive' }, tabId: 'archive' };
  const tabId = placeCard(card, kind, today, layout);
  if (kind === 'daily' && !activePause(card, today)) return { where: { type: 'daily' }, tabId };
  if (tabId === null) return { where: { type: 'draft' }, tabId };
  if (tabId === layout.tabFor(today)) return { where: { type: 'today' }, tabId };
  if (card.dueDate !== null && !singleDay(layout, tabId)) {
    return { where: { type: 'date', date: card.dueDate, tabId }, tabId };
  }
  return { where: { type: 'tab', tabId }, tabId };
}

/** Where `card` is today. */
export function cardWhere(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  settings: TabSettings,
): CardWhere {
  return whereIn(card, kind, today, tabLayout(today, settings)).where;
}

/** Lower case, accents stripped, spaces squeezed: "Café  List" → "cafe list". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** The search matches the title or any text in the details (an empty search matches all). */
export function matchesSearch(card: Card, search: string): boolean {
  const needle = fold(search);
  if (needle === '') return true;
  const haystack = fold([card.title, ...card.details.map((b) => b.text)].join(' '));
  return haystack.includes(needle);
}

const STATUS_RANK: Record<CardStatus, number> = { active: 0, archived: 1, done: 2, draft: 3 };
const LAST = '9999-12-31';

export function browseCards({ cards, categories, today, settings, query }: BrowseInput): CardRow[] {
  const layout = tabLayout(today, settings);
  const todayTab = layout.tabFor(today);
  const order = new Map(layout.tabs.map((t) => [t.id, t.order]));
  const categoryRank = new Map(categories.map((c, i) => [c.id, i]));

  const rows: CardRow[] = [];
  for (const card of cards) {
    const kind = kindOf(card.categoryId, categories);
    if (kind === undefined) continue;
    const { where, tabId } = whereIn(card, kind, today, layout);
    const paused = card.status === 'active' && activePause(card, today) !== null;
    rows.push({ card, kind, tabId, where, paused });
  }

  const due = (row: CardRow): boolean => {
    if (query.due === 'any') return true;
    const { card, kind, tabId } = row;
    if (card.status !== 'active') return false;
    switch (query.due) {
      case 'overdue':
        return kind !== 'daily' && card.dueDate !== null && card.dueDate < today;
      case 'today':
        return tabId === todayTab;
      case 'week':
        return tabId !== null && singleDay(layout, tabId);
      case 'none':
        return kind !== 'daily' && card.dueDate === null;
    }
  };

  const shown = rows.filter(
    (row) =>
      query.statuses.includes(row.card.status) &&
      (query.categoryIds.length === 0 || query.categoryIds.includes(row.card.categoryId)) &&
      (query.tabIds.length === 0 || (row.tabId !== null && query.tabIds.includes(row.tabId))) &&
      (query.routineId === null || row.card.routineId === query.routineId) &&
      (query.zoneId === null || row.card.zoneId === query.zoneId) &&
      (query.projectId === null || row.card.projectId === query.projectId) &&
      due(row) &&
      matchesSearch(row.card, query.search),
  );

  const title = (a: CardRow, b: CardRow) =>
    a.card.title.localeCompare(b.card.title, undefined, { sensitivity: 'base' }) ||
    (a.card.id < b.card.id ? -1 : a.card.id > b.card.id ? 1 : 0);
  const kindRank = (row: CardRow) =>
    categoryRank.get(row.card.categoryId) ?? CARD_KINDS.indexOf(row.kind) + categories.length;
  // Box order: the day a card comes up (today for daily and overdue cards), then the folder.
  const day = (row: CardRow): string => {
    const { card, kind, tabId } = row;
    if (kind === 'daily' || tabId === todayTab) return today;
    if (card.dueDate !== null) return maxDate(card.dueDate, today);
    const range = tabId === null ? null : layout.ranges.get(tabId);
    return range ? range.start : LAST;
  };
  const compare: Record<CardSort, (a: CardRow, b: CardRow) => number> = {
    box: (a, b) =>
      STATUS_RANK[a.card.status] - STATUS_RANK[b.card.status] ||
      (day(a) < day(b) ? -1 : day(a) > day(b) ? 1 : 0) ||
      (order.get(a.tabId ?? '') ?? Infinity) - (order.get(b.tabId ?? '') ?? Infinity) ||
      kindRank(a) - kindRank(b) ||
      title(a, b),
    title,
    type: (a, b) => kindRank(a) - kindRank(b) || title(a, b),
    newest: (a, b) =>
      (a.card.createdAt < b.card.createdAt ? 1 : a.card.createdAt > b.card.createdAt ? -1 : 0) ||
      title(a, b),
    updated: (a, b) =>
      (a.card.updatedAt < b.card.updatedAt ? 1 : a.card.updatedAt > b.card.updatedAt ? -1 : 0) ||
      title(a, b),
  };
  return shown.sort(compare[query.sort]);
}
