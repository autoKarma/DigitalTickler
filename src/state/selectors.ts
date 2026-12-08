/** Derived views of the app state. Pure functions, so components can memoize them. */
import {
  catchUpItems,
  pendingReview,
  placeCard,
  type PendingReview,
  type CatchUpItem,
  tableEntries,
  tableSlots,
  todayCards,
  type TableEntry,
  type TableSlot,
  type TodayTable,
} from '@domain/advance';
import {
  kindOf,
  type Card,
  type Category,
  type CompletionRecord,
  type LocalDate,
  type Routine,
  type Settings,
} from '@domain/model';
import { tabLayout } from '@domain/tabs';
import type { CardBoxSection } from '@ui/MiniCardBox/MiniCardBox';
import type { ThemeSettings } from '@ui/theme/theme';

/**
 * The user's card box: one section per tab of their mode, front to back, holding the
 * cards that are behind that tab today (WL 3). Drafts, done and unfiled cards are not in
 * the box.
 */
export function boxSections(
  settings: Settings,
  categories: readonly Category[],
  cards: readonly Card[],
  today: LocalDate,
): CardBoxSection[] {
  const layout = tabLayout(today, settings);
  const byTab = new Map<
    string,
    { categoryId: string; color: string | null; tabId: string | null }[]
  >();
  for (const card of cards) {
    const kind = kindOf(card.categoryId, categories);
    if (kind === undefined) continue;
    const tabId = placeCard(card, kind, today, layout);
    if (tabId === null) continue;
    const list = byTab.get(tabId) ?? [];
    list.push({ categoryId: card.categoryId, color: card.color, tabId: card.tabId });
    byTab.set(tabId, list);
  }
  return [...layout.tabs]
    .sort((a, b) => a.order - b.order)
    .map((tab) => ({
      id: tab.id,
      label: tab.label,
      abbr: tab.abbreviation,
      colorId: tab.colorId,
      cards: byTab.get(tab.id) ?? [],
    }));
}

/** The colors and font the user chose, for the theme. */
export function themeSettings(settings: Settings, categories: readonly Category[]): ThemeSettings {
  const categoryColors: Record<string, string> = {};
  for (const category of categories) {
    if (category.color !== null) categoryColors[category.id] = category.color;
  }
  return {
    categoryColors,
    tabColors: settings.tabColors,
    handwriting: settings.handwriting,
    fontScale: settings.fontScale,
    mode: settings.mode,
  };
}

/** The card the user was last writing, to pick up where they left off. */
export function latestDraft(cards: readonly Card[]): Card | undefined {
  return cards
    .filter((c) => c.status === 'draft')
    .reduce<Card | undefined>(
      (latest, c) => (!latest || c.updatedAt > latest.updatedAt ? c : latest),
      undefined,
    );
}

export interface TodayView {
  /** The cards to do and the gaps completed cards left, in table order (WL 8.1, 8.5). */
  slots: TableSlot[];
  /** The slots with each routine's cards gathered onto its routine card (part 5.2a). */
  entries: TableEntry[];
  /** Cards completed from the table today, oldest first: the pile at the bottom left. */
  pile: Card[];
  /** Cards skipped or moved off the table today, oldest first: the pile at the bottom right. */
  skippedPile: Card[];
  /** The finished cards that can be put back on Today (D-100). */
  canPutBack: ReadonlySet<string>;
  /** At least one gap, so the Condense button shows. */
  hasGaps: boolean;
}

/** What the Today screen shows. */
export function todayView(
  settings: Settings,
  categories: readonly Category[],
  cards: readonly Card[],
  todayRecords: readonly CompletionRecord[],
  table: TodayTable,
  today: LocalDate,
  routines: readonly Routine[] = [],
): TodayView {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const known = (ids: readonly string[]) =>
    ids.map((id) => byId.get(id)).filter((c): c is Card => c !== undefined);
  const onTable = todayCards({ cards, categories, records: todayRecords, today, settings });
  const slots = tableSlots(onTable, known(table.gaps), categories, table.placed);
  const entries = tableEntries(slots, routines, categories, table.placed);
  return {
    slots,
    entries,
    pile: known(table.done),
    skippedPile: known(table.skipped),
    canPutBack: new Set(Object.keys(table.finished)),
    // A ticked routine item leaves no gap while the routine still has items to do.
    hasGaps: entries.some((e) => e.gap),
  };
}

/** The past days still to mark on the catch-up screen (WL 8.8; D-084), oldest first. */
export function pendingCatchUp(state: {
  cards: readonly Card[];
  categories: readonly Category[];
  pastRecords: readonly CompletionRecord[];
  today: LocalDate;
  catchUpFrom: LocalDate | null;
}): CatchUpItem[] {
  return catchUpItems({
    cards: state.cards,
    categories: state.categories,
    records: state.pastRecords,
    today: state.today,
    from: state.catchUpFrom ?? undefined,
  });
}

/** The weekly review on offer today, or null (part 9.1, D-167). */
export function currentReview(state: {
  cards: readonly Card[];
  categories: readonly Category[];
  today: LocalDate;
  settings: Settings;
  reviewDoneOn: LocalDate | null;
}): PendingReview | null {
  return pendingReview(state);
}

/** Whether Today shows the weekly review banner: a review is on offer and not put off today. */
export function showsReviewBanner(
  review: PendingReview | null,
  state: { today: LocalDate; reviewSnoozedOn: LocalDate | null },
): boolean {
  return review !== null && state.reviewSnoozedOn !== state.today;
}
