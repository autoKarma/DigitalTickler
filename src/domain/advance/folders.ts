/**
 * Opening a folder in the card box (part 6.4, D-117): the cards behind one tab, placed
 * exactly as the box picture places them, in the same order as on Today.
 */
import type { Card } from '../model/card';
import { kindOf, type Category } from '../model/category';
import type { LocalDate } from '../model/localDate';
import type { TabId } from '../model/tab';
import { tabLayout, type TabSettings } from '../tabs/engine';
import { placeCard } from './placement';
import { compareTableOrder } from './today';

export interface FolderInput {
  cards: readonly Card[];
  categories: readonly Category[];
  today: LocalDate;
  settings: TabSettings;
}

/** The cards behind `tabId` today, in table order (kind, then oldest first). */
export function folderCards(
  { cards, categories, today, settings }: FolderInput,
  tabId: TabId,
): Card[] {
  const layout = tabLayout(today, settings);
  const order = (card: Card) => ({
    kind: kindOf(card.categoryId, categories),
    createdAt: card.createdAt,
    id: card.id,
  });
  return cards
    .filter((card) => {
      const kind = kindOf(card.categoryId, categories);
      return kind !== undefined && placeCard(card, kind, today, layout) === tabId;
    })
    .sort((a, b) => compareTableOrder(order(a), order(b)));
}

/** Today's own folder: opening it shows Today. */
export function isTodayFolder(tabId: TabId, today: LocalDate, settings: TabSettings): boolean {
  return tabLayout(today, settings).tabFor(today) === tabId;
}
