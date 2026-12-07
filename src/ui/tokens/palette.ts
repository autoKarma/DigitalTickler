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

/**
 * Card colors that differ in the Daily / Weekly / Monthly mode (D-174): daily cards are
 * yellow and ideas lavender there, and repeating cards take the color of their tab, Weekly
 * blue and Monthly white.
 */
export const broadCardColors = {
  daily: '#fbf0b9', // yellow
  idea: '#ebe2f7', // soft lavender, a lighter cousin of the Archive tab
  weekly: '#d4e5f7', // blue
  monthly: '#fffdf8', // white (a touch warm, like card stock)
} as const;

/** Tab divider colors. */
export const defaultTabColors: Record<TabColorId, string> = {
  day: '#f6c4d2', // pink: days of the week
  daily: '#f5e39a', // yellow: the Daily tab of Daily / Weekly / Monthly (D-174)
  weekly: '#bfd7f1', // blue: its Weekly tab
  monthly: '#faf6ec', // white: its Monthly tab, a shade deeper than card stock to show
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
 * A card's own color (part 7.2d, D-141, D-143): 36 chips, no free color picker. Two rows of
 * pastels (one of each family, so no two look alike), then four rows of bolder colors:
 * warm and cool brights, neons, and deep shades. Dark ones get white text, by contrast
 * (`swatchFromBase`). The names are for screen readers.
 */
export const cardColorPresets: readonly { name: string; color: string }[] = [
  // Pastels
  { name: 'Blush', color: '#f9d5df' },
  { name: 'Peach', color: '#fbd8bf' },
  { name: 'Butter', color: '#fff1c4' },
  { name: 'Mint', color: '#d6eed3' },
  { name: 'Sky', color: '#d4e5f7' },
  { name: 'Lavender', color: '#e3d6f2' },
  { name: 'White', color: '#fffdf8' },
  { name: 'Sand', color: '#ece2cf' },
  { name: 'Pear', color: '#ebf2bf' },
  { name: 'Seafoam', color: '#cdeee2' },
  { name: 'Periwinkle', color: '#d9d7f4' },
  { name: 'Silver', color: '#dcdcdc' },
  // Warm brights
  { name: 'Strawberry', color: '#e5677f' },
  { name: 'Tomato', color: '#e8563f' },
  { name: 'Tangerine', color: '#f0904a' },
  { name: 'Sunflower', color: '#f5c43c' },
  { name: 'Lime', color: '#9ccc4f' },
  { name: 'Emerald', color: '#3fa577' },
  // Cool brights
  { name: 'Teal', color: '#1e6e6c' },
  { name: 'Turquoise', color: '#2fb8c4' },
  { name: 'Ocean', color: '#2f66a3' },
  { name: 'Indigo', color: '#5359b8' },
  { name: 'Violet', color: '#8352b8' },
  { name: 'Magenta', color: '#a3407e' },
  // Neons
  { name: 'Neon pink', color: '#ff3fa4' },
  { name: 'Neon orange', color: '#ff7a1a' },
  { name: 'Neon yellow', color: '#f2ff26' },
  { name: 'Neon green', color: '#39ff6a' },
  { name: 'Neon blue', color: '#1ff0ff' },
  { name: 'Neon purple', color: '#b14bff' },
  // Deep shades
  { name: 'Burgundy', color: '#8c2f45' },
  { name: 'Rust', color: '#a34722' },
  { name: 'Olive', color: '#5d6a22' },
  { name: 'Navy', color: '#2f3f73' },
  { name: 'Cocoa', color: '#7f5f4b' },
  { name: 'Slate', color: '#56636f' },
];
