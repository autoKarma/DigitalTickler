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
