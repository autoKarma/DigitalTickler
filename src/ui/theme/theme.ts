/**
 * The theme: default palette + user settings → concrete colors and CSS custom properties.
 * Pure TypeScript (no React), so it is easy to test and to reuse in Settings later.
 */
import {
  adjust,
  contrastRatio,
  hexToRgb,
  hslToRgb,
  isHexColor,
  rgbToHex,
  rgbToHsl,
} from '@ui/tokens/color';
import { FONT_SCALE_MAX, FONT_SCALE_MIN, type ModeId } from '@domain/model';
import {
  broadCardColors,
  BUILT_IN_CATEGORY_IDS,
  defaultCategoryColors,
  defaultSkipColors,
  defaultTabColors,
  neutrals,
  TAB_COLOR_IDS,
  type BuiltInCategoryId,
  type TabColorId,
} from '@ui/tokens/palette';
import {
  card,
  fontFamily,
  fontSize,
  fontWeight,
  motion,
  radius,
  shadow,
  space,
} from '@ui/tokens/tokens';

/** Everything a card, mini card or tab needs to paint itself in one color family. */
export interface Swatch {
  /** Fill color. */
  paper: string;
  /** Border / divider color, a little darker than the paper. */
  edge: string;
  /** "Completed" color in the metrics strip (WL 7.5: slightly darker variant). */
  metric: string;
  /**
   * "Skipped" color in the metrics strip: a light gray tuned to the paper, so it reads as
   * gray on any card instead of taking on the opposite hue (D-095, D-097).
   */
  skip: string;
  /** Text color with readable contrast on the paper. */
  ink: string;
  /**
   * Quieter text on the paper: the type label (`label`, about 80% ink) and the zone and
   * metrics count (`soft`, about 70% ink). Never below 4.5:1, so on a bold paper they are
   * a little stronger (11.3, D-181).
   */
  label: string;
  soft: string;
}

/** User-configurable parts of the look (stored with the rest of Settings later). */
export interface ThemeSettings {
  /** Base color per category id (built-in or custom). Invalid colors fall back to defaults. */
  categoryColors?: Partial<Record<string, string>>;
  tabColors?: Partial<Record<TabColorId, string>>;
  /** Handwritten font for card text. Off by default (D-034). */
  handwriting?: boolean;
  /** Card text size multiplier, 0.75–2 (WL 8.2; part 7.3a). */
  fontScale?: number;
  /** The card-box layout: Daily / Weekly / Monthly has its own default colors (D-174). */
  mode?: ModeId;
}

export interface Theme {
  mode: ModeId;
  categories: Record<BuiltInCategoryId, Swatch> & Record<string, Swatch>;
  /** Repeating cards behind the Weekly and Monthly tabs (Daily / Weekly / Monthly, D-174). */
  frequencies: Record<'weekly' | 'monthly', Swatch>;
  tabs: Record<TabColorId, Swatch>;
  handwriting: boolean;
  fontScale: number;
}

/**
 * The skipped gray for a paper color (D-097): the paper's hue at low saturation, about ten
 * points darker (no lighter than 82% so it shows on white). Pinks and magentas lean warm
 * instead, toward red-orange: next to pink, a gray with any blue in it looks blue.
 */
export function skipGray(base: string): string {
  const { h, l } = rgbToHsl(hexToRgb(base));
  const hue = h >= 290 || h < 10 ? 10 : h;
  return rgbToHex(hslToRgb({ h: hue, s: 11, l: Math.min(Math.round(l - 10), 82) }));
}

/** White text on a paper too dark for black to read well (D-141's bolder card colors). */
const WHITE = '#ffffff';

/**
 * The text color for a paper (WCAG contrast): the soft ink on light papers, else black or
 * white, whichever reads better (D-144).
 */
export function inkFor(base: string): string {
  if (contrastRatio(base, neutrals.ink) >= 7) return neutrals.ink;
  return contrastRatio(base, '#000000') >= contrastRatio(base, WHITE) ? '#000000' : WHITE;
}

/**
 * Derives the full swatch from one base (paper) color; `skip` overrides the derived gray.
 * On a dark paper (white text) the metrics squares are lighter than the paper instead of
 * darker, so they still show.
 */
export function swatchFromBase(base: string, skip?: string): Swatch {
  const ink = inkFor(base);
  const dark = ink === WHITE;
  const edge = adjust(base, -9, -20);
  const metric = dark ? adjust(base, 22, -10) : adjust(base, -17, -15);
  return {
    paper: base.toLowerCase(),
    edge,
    metric,
    skip: skip ?? skipGrayFor(base, dark),
    ink,
    label: fadedInk(ink, base, 0.8),
    soft: fadedInk(ink, base, 0.7),
  };
}

/** WCAG AA for text. */
const READABLE = 4.5;

/**
 * `ink` faded toward the paper to about `strength`, but no further than still reads at
 * 4.5:1: the same as CSS opacity on a pastel, a little stronger on a bold color.
 */
export function fadedInk(ink: string, paper: string, strength: number): string {
  const a = hexToRgb(ink);
  const b = hexToRgb(paper);
  for (let alpha = strength; alpha < 1; alpha += 0.05) {
    const mix = (x: number, y: number) => Math.round(x * alpha + y * (1 - alpha));
    const faded = rgbToHex({ r: mix(a.r, b.r), g: mix(a.g, b.g), b: mix(a.b, b.b) });
    if (contrastRatio(faded, paper) >= READABLE) return faded;
  }
  return ink.toLowerCase();
}

/**
 * The skipped gray for any paper. On a dark paper (white text) it is lighter than the paper.
 * On a saturated mid-tone (e.g. a neon) the usual gray can be as bright as the paper, so it
 * steps darker until it shows (D-143).
 */
function skipGrayFor(base: string, dark: boolean): string {
  const { h, l } = rgbToHsl(hexToRgb(base));
  if (dark) return rgbToHex(hslToRgb({ h, s: 8, l: Math.round(l + 14) }));
  let gray = skipGray(base);
  for (let step = 5; contrastRatio(base, gray) < 1.15 && step <= 50; step += 5) {
    const hue = h >= 290 || h < 10 ? 10 : h;
    gray = rgbToHex(hslToRgb({ h: hue, s: 11, l: Math.min(Math.round(l - 10), 82) - step }));
  }
  return gray;
}

function pickColor(candidate: string | undefined, fallback: string): string {
  return candidate !== undefined && isHexColor(candidate) ? candidate : fallback;
}

export function createTheme(settings: ThemeSettings = {}): Theme {
  const categoryColors = settings.categoryColors ?? {};
  const mode = settings.mode ?? 'daysSeasons';
  // Daily cards are yellow and ideas lavender in Daily / Weekly / Monthly (D-174).
  const defaults: Record<BuiltInCategoryId, string> =
    mode === 'broad'
      ? { ...defaultCategoryColors, daily: broadCardColors.daily, idea: broadCardColors.idea }
      : defaultCategoryColors;
  const categories: Record<string, Swatch> = {};
  for (const id of BUILT_IN_CATEGORY_IDS) {
    const base = pickColor(categoryColors[id], defaults[id]);
    const tuned =
      base.toLowerCase() === defaultCategoryColors[id] ? defaultSkipColors[id] : undefined;
    categories[id] = swatchFromBase(base, tuned);
  }
  for (const [id, color] of Object.entries(categoryColors)) {
    if (!(id in categories) && color !== undefined && isHexColor(color)) {
      categories[id] = swatchFromBase(color);
    }
  }
  const tabs = {} as Record<TabColorId, Swatch>;
  for (const id of TAB_COLOR_IDS) {
    tabs[id] = swatchFromBase(pickColor(settings.tabColors?.[id], defaultTabColors[id]));
  }
  return {
    mode,
    categories: categories as Theme['categories'],
    frequencies: {
      weekly: swatchFromBase(broadCardColors.weekly, defaultSkipColors.recurring),
      monthly: swatchFromBase(broadCardColors.monthly),
    },
    tabs,
    handwriting: settings.handwriting ?? false,
    fontScale: clampFontScale(settings.fontScale),
  };
}

function clampFontScale(scale: number | undefined): number {
  if (scale === undefined || !Number.isFinite(scale)) return 1;
  return Math.min(FONT_SCALE_MAX, Math.max(FONT_SCALE_MIN, scale));
}

/** The swatch for a category, falling back to the one-time (white) card for unknown ids. */
export function categorySwatch(theme: Theme, categoryId: string): Swatch {
  return theme.categories[categoryId] ?? theme.categories.oneTime;
}

const cardSwatches = new Map<string, Swatch>();

/**
 * The swatch for a card's type. In Daily / Weekly / Monthly, a repeating card takes its
 * tab's card color: Weekly blue, Monthly white (D-174).
 */
export function typeSwatch(
  theme: Theme,
  card: { categoryId: string; tabId?: string | null },
): Swatch {
  if (theme.mode === 'broad' && card.categoryId === 'recurring') {
    if (card.tabId === 'weekly' || card.tabId === 'monthly') return theme.frequencies[card.tabId];
  }
  return categorySwatch(theme, card.categoryId);
}

/**
 * The swatch a card is drawn in (part 7.2d, D-141): its own color when it has one, else
 * its type's (`typeSwatch`).
 */
export function cardSwatch(
  theme: Theme,
  card: { categoryId: string; color?: string | null; tabId?: string | null },
): Swatch {
  const color = card.color;
  if (color == null || !isHexColor(color)) return typeSwatch(theme, card);
  let swatch = cardSwatches.get(color);
  if (!swatch) {
    swatch = swatchFromBase(color);
    cardSwatches.set(color, swatch);
  }
  return swatch;
}

const doneSwatches = new Map<string, Swatch>();

/**
 * A card done this week or month, behind its Weekly or Monthly tab (D-175): its paper a
 * medium shade darker and a little grayer (lighter on a dark paper), until the period ends.
 */
export function doneSwatch(swatch: Swatch): Swatch {
  let done = doneSwatches.get(swatch.paper);
  if (!done) {
    const dark = swatch.ink === '#ffffff';
    done = swatchFromBase(adjust(swatch.paper, dark ? 9 : -9, -14));
    doneSwatches.set(swatch.paper, done);
  }
  return done;
}

function kebab(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

/** CSS custom properties that let one component paint itself in a swatch. */
export function swatchVars(swatch: Swatch): Record<string, string> {
  return {
    '--swatch-paper': swatch.paper,
    '--swatch-edge': swatch.edge,
    '--swatch-metric': swatch.metric,
    '--swatch-skip': swatch.skip,
    '--swatch-ink': swatch.ink,
    '--swatch-label': swatch.label,
    '--swatch-soft': swatch.soft,
  };
}

/** All design tokens as CSS custom properties, set on the document root by ThemeProvider. */
export function themeCssVars(theme: Theme): Record<string, string> {
  const vars: Record<string, string> = {};
  const add = (prefix: string, values: Record<string, string>) => {
    for (const [key, value] of Object.entries(values)) {
      vars[`--${prefix}-${kebab(key)}`] = value;
    }
  };
  add('space', space);
  add('radius', radius);
  add('font', fontFamily);
  add('text', fontSize);
  add('weight', fontWeight);
  add('shadow', shadow);
  add('color', neutrals);
  for (const [id, swatch] of Object.entries(theme.categories)) {
    add(`cat-${kebab(id)}`, { ...swatch });
  }
  for (const [id, swatch] of Object.entries(theme.tabs)) {
    add(`tab-${id}`, { ...swatch });
  }
  vars['--card-aspect'] = String(card.aspectRatio);
  vars['--card-metrics-share'] = String(card.metricsShare);
  vars['--duration-fast'] = `${String(motion.duration.fast * 1000)}ms`;
  vars['--duration-base'] = `${String(motion.duration.base * 1000)}ms`;
  vars['--duration-slow'] = `${String(motion.duration.slow * 1000)}ms`;
  vars['--font-card'] = theme.handwriting ? fontFamily.hand : fontFamily.sans;
  vars['--card-text-scale'] = String(theme.fontScale);
  return vars;
}
