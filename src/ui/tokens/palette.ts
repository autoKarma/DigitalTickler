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

/**
 * A card's own color (part 7.2d, D-141): 36 chips, no free color picker. Four rows of soft
 * card-stock colors, then a row of bolder ones (dark enough ones get white text, by
 * contrast: `swatchFromBase`). The names are for screen readers.
 */
export const cardColorPresets: readonly { name: string; color: string }[] = [
  // Pinks, reds and oranges
  { name: 'Blush', color: '#f9d5df' },
  { name: 'Rose', color: '#f5c0cc' },
  { name: 'Coral', color: '#f8c9bc' },
  { name: 'Peach', color: '#fbd8bf' },
  { name: 'Apricot', color: '#fde3c5' },
  { name: 'Butter', color: '#fff1c4' },
  // Yellows, greens and teals
  { name: 'Lemon', color: '#fbf0b9' },
  { name: 'Pear', color: '#ebf2bf' },
  { name: 'Mint', color: '#d6eed3' },
  { name: 'Sage', color: '#dfe8d2' },
  { name: 'Seafoam', color: '#cdeee2' },
  { name: 'Aqua', color: '#c9ebed' },
  // Blues and purples
  { name: 'Sky', color: '#d4e5f7' },
  { name: 'Powder', color: '#cdd9f2' },
  { name: 'Periwinkle', color: '#d9d7f4' },
  { name: 'Lavender', color: '#e3d6f2' },
  { name: 'Lilac', color: '#eed5ee' },
  { name: 'Orchid', color: '#f4d1e5' },
  // Whites and grays
  { name: 'White', color: '#fffdf8' },
  { name: 'Cream', color: '#f8f1e3' },
  { name: 'Sand', color: '#ece2cf' },
  { name: 'Stone', color: '#e3e0d8' },
  { name: 'Mist', color: '#dfe5ea' },
  { name: 'Silver', color: '#dcdcdc' },
  // Bolder
  { name: 'Strawberry', color: '#e5677f' },
  { name: 'Tangerine', color: '#f0904a' },
  { name: 'Sunflower', color: '#f5c43c' },
  { name: 'Lime', color: '#9ccc4f' },
  { name: 'Emerald', color: '#3fa577' },
  { name: 'Teal', color: '#2b8f8d' },
  { name: 'Ocean', color: '#3a78b8' },
  { name: 'Indigo', color: '#5359b8' },
  { name: 'Violet', color: '#8352b8' },
  { name: 'Magenta', color: '#b84d8f' },
  { name: 'Cocoa', color: '#7f5f4b' },
  { name: 'Slate', color: '#56636f' },
];
