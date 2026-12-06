/**
 * The quick date chips above the keyboard in the card editor (D-103): one tap files the
 * card behind that tab, like dropping it there (D-078).
 */
import type { LocalDate } from '../model/localDate';
import type { TabId } from '../model/tab';
import { addDays, addMonths, parts } from '../tabs/dates';
import { MONTH_TAB_IDS } from '../tabs/daysSeasons';
import { tabLayout, type TabSettings } from '../tabs/engine';

export interface QuickFileChip {
  label: string;
  tabId: TabId;
}

/**
 * Today · Tomorrow · Next week · Next month, as tabs of the user's layout. A layout without
 * one of these tabs (a later mode) simply has no chip for it. Classic has no Next week or
 * Next month tab (D-172): Next week is the day tab a week from today, and Next month is
 * next month's tab.
 */
export function quickFileChips(today: LocalDate, settings: TabSettings): QuickFileChip[] {
  const layout = tabLayout(today, settings);
  const has = (id: TabId) => layout.tabs.some((tab) => tab.id === id);
  const chips: QuickFileChip[] = [
    { label: 'Today', tabId: layout.tabFor(today) },
    { label: 'Tomorrow', tabId: layout.tabFor(addDays(today, 1)) },
    ...(settings.mode === 'classic'
      ? [
          { label: 'Next week', tabId: layout.tabFor(addDays(today, 7)) },
          {
            label: 'Next month',
            tabId: MONTH_TAB_IDS[parts(addMonths(today, 1)).month - 1] as TabId,
          },
        ]
      : [
          { label: 'Next week', tabId: 'nextWeek' },
          { label: 'Next month', tabId: 'nextMonth' },
        ]),
  ];
  return chips.filter((chip) => has(chip.tabId));
}
