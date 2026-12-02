/**
 * Fixed design tokens: spacing, type, shapes, shadows and motion.
 * Colors live in `palette.ts` (defaults) and `../theme/theme.ts` (configurable).
 * Everything here is exposed to CSS as custom properties by `themeCssVars`.
 */

export const space = {
  '0': '0',
  '1': '4px',
  '2': '8px',
  '3': '12px',
  '4': '16px',
  '5': '24px',
  '6': '32px',
  '7': '48px',
} as const;

export const radius = {
  card: '5px',
  mini: '3px',
  tab: '10px',
  control: '10px',
  pill: '999px',
} as const;

export const fontFamily = {
  /** System UI font: fast (no download) and native-feeling on every platform. */
  sans: 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  /** Handwritten-feel option for card text (bundled, works offline). Off by default (D-034). */
  hand: '"Patrick Hand", "Segoe Print", "Bradley Hand", cursive',
} as const;

export const fontSize = {
  xs: '0.75rem',
  sm: '0.875rem',
  md: '1rem',
  lg: '1.25rem',
  xl: '1.5rem',
  xxl: '2rem',
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  bold: '650',
} as const;

/** Index card geometry: a 3×5 card, landscape. */
export const card = {
  /** width / height */
  aspectRatio: 5 / 3,
  /** Share of the card height reserved for the metrics strip (WL 7.4.5: bottom quarter or fifth). */
  metricsShare: 0.2,
} as const;

export const shadow = {
  card: '0 1px 1px rgb(60 45 30 / 0.10), 0 2px 6px rgb(60 45 30 / 0.10)',
  lifted: '0 6px 12px rgb(60 45 30 / 0.16), 0 14px 28px rgb(60 45 30 / 0.14)',
  mini: '0 1px 2px rgb(60 45 30 / 0.18)',
  toast: '0 4px 14px rgb(60 45 30 / 0.14)',
} as const;

/** Durations in seconds (Framer Motion's unit) and cubic-bezier easings. */
export const motion = {
  duration: {
    fast: 0.12,
    base: 0.22,
    slow: 0.4,
  },
  easing: {
    standard: [0.2, 0, 0, 1],
    enter: [0, 0, 0, 1],
    exit: [0.3, 0, 1, 1],
  },
} as const;

export type MotionEasing = keyof typeof motion.easing;
