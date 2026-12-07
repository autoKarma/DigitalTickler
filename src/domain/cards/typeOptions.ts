/**
 * The choices in the card editor's type row (WL 7.4.6). In Daily / Weekly / Monthly the
 * single Recurring type becomes two, Weekly and Monthly: a repeating card behind that tab
 * (D-174). Elsewhere each type is one choice.
 */
import type { Card } from '../model/card';
import type { Category } from '../model/category';
import type { Frequency } from '../model/recurrence';
import type { ModeId } from '../model/tab';
import { homeTab } from '../advance/frequency';
import { isFrequencyTab, type FrequencyTabId } from '../tabs/broad';

export interface TypeOption {
  /** Unique within the row: the category id, or `recurring:weekly` / `recurring:monthly`. */
  key: string;
  categoryId: string;
  /** The tab the choice puts a repeating card behind (Daily / Weekly / Monthly). */
  tabId: FrequencyTabId | null;
  name: string;
}

const FREQUENCY_NAMES: Record<FrequencyTabId, string> = { weekly: 'Weekly', monthly: 'Monthly' };
/** The schedules that suit each tab: weekly patterns for Weekly, monthly ones for Monthly. */
const FREQUENCY_RULES: Record<FrequencyTabId, Frequency> = { weekly: 'weekly', monthly: 'monthly' };

const plain = (category: Category): TypeOption => ({
  key: category.id,
  categoryId: category.id,
  tabId: null,
  name: category.name,
});

/** The type row, in order: built-in types first, then the user's own (D-161). */
export function typeOptions(categories: readonly Category[], mode: ModeId): TypeOption[] {
  const ordered = [...categories].sort((a, b) => Number(b.builtIn) - Number(a.builtIn));
  if (mode !== 'broad') return ordered.map(plain);
  return ordered.flatMap((category) =>
    category.id === 'recurring'
      ? (['weekly', 'monthly'] as const).map((tabId) => ({
          key: `recurring:${tabId}`,
          categoryId: 'recurring',
          tabId,
          name: FREQUENCY_NAMES[tabId],
        }))
      : [plain(category)],
  );
}

/** The choice a card shows as picked. A repeating card with no tab goes by its schedule. */
export function typeKeyOf(card: Pick<Card, 'categoryId' | 'tabId' | 'recurrence'>, mode: ModeId) {
  if (mode !== 'broad' || card.categoryId !== 'recurring') return card.categoryId;
  return `recurring:${homeTab(card) ?? 'weekly'}`;
}

/**
 * What picking Weekly or Monthly changes (D-174): the repeating type behind that tab. A
 * schedule that suits the tab is kept; any other goes, so the card has none until one is
 * set. Picking another type takes the card out of the Weekly or Monthly tab.
 */
export function frequencyChange(card: Card, option: TypeOption): Partial<Card> {
  if (option.tabId !== null) {
    const fits = card.recurrence?.freq === FREQUENCY_RULES[option.tabId];
    return {
      categoryId: option.categoryId,
      tabId: option.tabId,
      dueDate: null,
      recurrence: fits ? card.recurrence : null,
    };
  }
  return isFrequencyTab(card.tabId) ? { tabId: null } : {};
}

/**
 * The type name a card shows in its corner: "Weekly" or "Monthly" for a repeating card in
 * Daily / Weekly / Monthly (D-174), else its type's name. Empty for an unknown type.
 */
export function typeName(
  card: Pick<Card, 'categoryId' | 'tabId' | 'recurrence'>,
  categories: readonly Category[],
  mode: ModeId,
): string {
  if (mode === 'broad' && card.categoryId === 'recurring') {
    return FREQUENCY_NAMES[homeTab(card) ?? 'weekly'];
  }
  return categories.find((c) => c.id === card.categoryId)?.name ?? '';
}
