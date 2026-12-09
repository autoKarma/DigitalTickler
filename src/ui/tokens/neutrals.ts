/**
 * Non-category colors (D-037). Kept free of imports: the Vite config loads this file
 * through `src/app/pwa-config.ts`.
 */
export const neutrals = {
  /** The "table" the cards lie on. */
  table: '#efebe3',
  /**
   * The three areas of the Today table (D-182), each a faint tone of the table: morning a
   * little lighter and warmer, afternoon the table itself, evening a little cooler and
   * darker. The `Bar` tones are stronger: the area bars and areas while a card is carried.
   */
  tableMorning: '#f7f1e4',
  tableAfternoon: '#efebe3',
  tableEvening: '#e6e4e7',
  tableMorningBar: '#f2e3c4',
  tableAfternoonBar: '#e4ddcf',
  tableEveningBar: '#d8d7e1',
  /** The table on the catch-up screen: a cooler tone, so past days feel different (D-086). */
  tablePast: '#e4e9ef',
  /** Raised surfaces that are not cards (sheets, toasts). */
  surface: '#fffdf8',
  ink: '#2e2a30',
  inkMuted: '#625b68',
  line: '#d8d1c4',
  /**
   * Metrics: a skipped day (WL 7.5: light, unobtrusive gray). A neutral fallback; cards
   * use their own tuned gray (`Swatch.skip`, D-095, D-097).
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
