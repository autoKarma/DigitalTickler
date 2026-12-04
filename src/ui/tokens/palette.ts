/**
 * Default colors (WL 5: pastel variants). Card and tab colors are only the *defaults*:
 * the theme derives the full swatch (edge, metric, ink) from each base color, so a user's
 * chosen color in Settings works the same way.
 */

import type { BuiltInCategoryId, TabColorId } from '@domain/model';

// The id lists are defined once, in the domain model.
export { BUILT_IN_CATEGORY_IDS, TAB_COLOR_IDS } from '@domain/model';
export type { BuiltInCategoryId, TabColorId } from '@domain/model';

/** Card colors by category. */
export const defaultCategoryColors: Record<BuiltInCategoryId, string> = {
  daily: '#f9d5df', // pink
  recurring: '#d4e5f7', // blue
  oneTime: '#fffdf8', // white (a touch warm, like card stock)
  idea: '#fbf0b9', // yellow
  project: '#d6eed3', // green
};

/**
 * "Skipped" squares on the built-in cards in their default colors, chosen by eye (D-097).
 * Other colors (custom ones, or a card type given another color) use `skipGray`.
 */
export const defaultSkipColors: Partial<Record<BuiltInCategoryId, string>> = {
  daily: '#d3cbca', // a soft warm gray: pink pulls a cooler gray toward blue
  recurring: '#c6ccd2', // a cool gray, dark enough to show on the blue
};

/** Tab divider colors. */
export const defaultTabColors: Record<TabColorId, string> = {
  day: '#f6c4d2', // pink: days of the week
  future: '#bfd7f1', // blue: future dates
  archive: '#ddd0f1', // purple: archive
};

// Neutrals live in their own file so the Vite config can load them (via pwa-config)
// without pulling in the domain model.
export { neutrals, type NeutralId } from './neutrals';

/**
 * Preset colors for metrics squares (part 4.3), offered beside "Default" and a custom color.
 * Soft, so the strip stays quiet (WL 7.5). The names are for screen readers.
 */
export const metricsCompletePresets: readonly { name: string; color: string }[] = [
  { name: 'Rose', color: '#e6a3b5' },
  { name: 'Sky', color: '#93b6dc' },
  { name: 'Sage', color: '#9cc49a' },
  { name: 'Lavender', color: '#b8a5dc' },
  { name: 'Apricot', color: '#edb88b' },
  { name: 'Teal', color: '#8bc2bc' },
];

export const metricsSkipPresets: readonly { name: string; color: string }[] = [
  { name: 'Warm gray', color: '#d3cbca' },
  { name: 'Cool gray', color: '#c6ccd2' },
  { name: 'Stone', color: '#d4d1c8' },
  { name: 'Silver', color: '#cdcdcd' },
  { name: 'Sand', color: '#dfd6c4' },
  { name: 'Mist', color: '#d6dde3' },
];
