/**
 * Sample content for the style guide only. Real category names come from Settings (Phase 2+).
 */
import type { CardBoxSection } from '@ui/MiniCardBox/MiniCardBox';
import type { BuiltInCategoryId, TabColorId } from '@ui/tokens/palette';

export const CATEGORY_LABELS: Record<BuiltInCategoryId, string> = {
  daily: 'Daily',
  recurring: 'Recurring',
  oneTime: 'One-time',
  idea: 'Idea',
  project: 'Project',
};

export const TAB_LABELS: Record<TabColorId, string> = {
  day: 'Days of the week',
  future: 'Future dates',
  archive: 'Archive',
};

export const SAMPLE_TABS: { label: string; colorId: TabColorId }[] = [
  { label: 'Sunday', colorId: 'day' },
  { label: 'Monday', colorId: 'day' },
  { label: 'Tuesday', colorId: 'day' },
  { label: 'Wednesday', colorId: 'day' },
  { label: 'Thursday', colorId: 'day' },
  { label: 'Friday', colorId: 'day' },
  { label: 'Saturday', colorId: 'day' },
  { label: 'Next week', colorId: 'future' },
  { label: 'This month', colorId: 'future' },
  { label: 'Next month', colorId: 'future' },
  { label: 'Winter', colorId: 'future' },
  { label: 'Spring', colorId: 'future' },
  { label: 'Someday', colorId: 'future' },
  { label: 'Archive', colorId: 'archive' },
];

export type DayMark = 'done' | 'skip' | 'blank';

/** Two weeks of sample metrics (D = done, S = skip, . = no record). */
export function sampleDays(pattern: string): DayMark[] {
  return Array.from({ length: pattern.length }, (_, i) => pattern.charAt(i)).map((c) =>
    c === 'D' ? 'done' : c === 'S' ? 'skip' : 'blank',
  );
}

const CARDS_PER_TAB: Record<string, BuiltInCategoryId[]> = {
  Sunday: ['daily', 'daily', 'oneTime'],
  Monday: ['daily', 'daily', 'recurring', 'oneTime', 'oneTime'],
  Tuesday: ['daily', 'daily', 'recurring'],
  Wednesday: ['daily', 'daily', 'oneTime', 'recurring', 'oneTime'],
  Thursday: ['daily', 'daily'],
  Friday: ['daily', 'daily', 'recurring', 'oneTime'],
  Saturday: ['daily', 'daily', 'oneTime', 'oneTime', 'oneTime', 'recurring'],
  'Next week': ['oneTime', 'recurring', 'oneTime', 'oneTime'],
  'This month': ['recurring', 'oneTime', 'recurring', 'oneTime', 'oneTime', 'recurring'],
  'Next month': ['recurring', 'oneTime'],
  Winter: ['recurring', 'oneTime', 'recurring'],
  Spring: ['recurring', 'recurring', 'oneTime', 'oneTime'],
  Someday: ['idea', 'idea', 'project', 'idea', 'oneTime', 'idea', 'project', 'idea'],
  Archive: ['project', 'project', 'project'],
};

/** Sample short tab names (real abbreviations come from the tab engine in 2.2). */
const SHORT_LABELS: Record<string, string> = {
  'Next week': 'Nx wk',
  'This month': 'This mo',
  'Next month': 'Nx mo',
  Someday: 'Some',
  Archive: 'Arch',
};

/** A sample box, front to back (D-041). */
export const SAMPLE_BOX: CardBoxSection[] = SAMPLE_TABS.map((tab) => ({
  id: tab.label,
  label: tab.label,
  abbr: SHORT_LABELS[tab.label] ?? tab.label.slice(0, 3),
  colorId: tab.colorId,
  cards: (CARDS_PER_TAB[tab.label] ?? []).map((categoryId) => ({ categoryId })),
}));

export const THIS_WEEK: CardBoxSection = {
  id: 'this-week',
  label: 'This week',
  colorId: 'future',
  cards: [{ categoryId: 'oneTime' }, { categoryId: 'recurring' }, { categoryId: 'oneTime' }],
};
