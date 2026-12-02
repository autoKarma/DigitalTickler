/**
 * Default colors (WL 5: pastel variants). Card and tab colors are only the *defaults*:
 * the theme derives the full swatch (edge, metric, ink) from each base color, so a user's
 * chosen color in Settings works the same way.
 */

export const BUILT_IN_CATEGORY_IDS = ['daily', 'recurring', 'oneTime', 'idea', 'project'] as const;
export type BuiltInCategoryId = (typeof BUILT_IN_CATEGORY_IDS)[number];

export const TAB_COLOR_IDS = ['day', 'future', 'archive'] as const;
export type TabColorId = (typeof TAB_COLOR_IDS)[number];

/** Card colors by category. */
export const defaultCategoryColors: Record<BuiltInCategoryId, string> = {
  daily: '#f9d5df', // pink
  recurring: '#d4e5f7', // blue
  oneTime: '#fffdf8', // white (a touch warm, like card stock)
  idea: '#fbf0b9', // yellow
  project: '#d6eed3', // green
};

/** Tab divider colors. */
export const defaultTabColors: Record<TabColorId, string> = {
  day: '#f6c4d2', // pink: days of the week
  future: '#bfd7f1', // blue: future dates
  archive: '#ddd0f1', // purple: archive
};

/** Non-category colors. */
export const neutrals = {
  /** The "table" the cards lie on. */
  table: '#efebe3',
  /** Raised surfaces that are not cards (sheets, toasts). */
  surface: '#fffdf8',
  ink: '#2e2a30',
  inkMuted: '#6a6370',
  line: '#d8d1c4',
  /** Metrics: a skipped day (WL 7.5: light, unobtrusive gray). */
  skip: '#d7d6db',
  /** Metrics: a day with no record yet. */
  blank: 'transparent',
  focus: '#3b6fd8',
  danger: '#b3261e',
  /** The miniature card box (kraft cardboard). */
  box: '#d2b78f',
  boxShade: '#b89a6e',
  /** Toast background. */
  inverse: '#2e2a30',
  inverseInk: '#fffdf8',
} as const;

export type NeutralId = keyof typeof neutrals;
