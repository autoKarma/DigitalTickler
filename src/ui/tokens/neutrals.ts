/**
 * Non-category colors (D-037). Kept free of imports: the Vite config loads this file
 * through `src/app/pwa-config.ts`.
 */
export const neutrals = {
  /** The "table" the cards lie on. */
  table: '#efebe3',
  /** The table on the catch-up screen: a cooler tone, so past days feel different (D-086). */
  tablePast: '#e4e9ef',
  /** Raised surfaces that are not cards (sheets, toasts). */
  surface: '#fffdf8',
  ink: '#2e2a30',
  inkMuted: '#6a6370',
  line: '#d8d1c4',
  /**
   * Metrics: a skipped day (WL 7.5: light, unobtrusive gray). A neutral gray; each card
   * mixes in a little of its own color (`Swatch.skip`, D-095).
   */
  skip: '#d2d2d2',
  /** Metrics: a day with no record yet. */
  blank: 'transparent',
  focus: '#3b6fd8',
  danger: '#b3261e',
  /** The miniature card box (kraft cardboard). */
  box: '#d2b78f',
  boxShade: '#b89a6e',
} as const;

export type NeutralId = keyof typeof neutrals;
