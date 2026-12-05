import type { CardWhere } from '@domain/cards/browse';
import type { Tab } from '@domain/model';
import { formatShortDate } from '@features/cardEditor/formatShortDate';

/** Where a card is, in words, for its row on the Cards page (part 7.2a). */
export function whereLabel(where: CardWhere, tabs: readonly Tab[]): string {
  switch (where.type) {
    case 'today':
      return 'Today';
    case 'daily':
      return 'Every day';
    case 'tab':
      return tabs.find((t) => t.id === where.tabId)?.label ?? where.tabId;
    case 'date':
      return formatShortDate(where.date);
    case 'archive':
      return 'Archive';
    case 'done':
      return 'Done';
    case 'draft':
      return 'Draft';
  }
}
