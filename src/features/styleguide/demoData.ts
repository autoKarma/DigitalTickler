/**
 * Sample content for the style guide only. Real category names come from Settings (Phase 2+).
 */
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
