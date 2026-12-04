/**
 * The theme: default palette + user settings → concrete colors and CSS custom properties.
 * Pure TypeScript (no React), so it is easy to test and to reuse in Settings later.
 */
import { adjust, contrastRatio, isHexColor, mix } from '@ui/tokens/color';
import {
  BUILT_IN_CATEGORY_IDS,
  defaultCategoryColors,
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
   * "Skipped" color in the metrics strip: the light gray with a little of the paper mixed
   * in, so it reads as gray on any card instead of taking on the opposite hue (D-095).
   */
  skip: string;
  /** Text color with readable contrast on the paper. */
  ink: string;
}

/** User-configurable parts of the look (stored with the rest of Settings later). */
export interface ThemeSettings {
  /** Base color per category id (built-in or custom). Invalid colors fall back to defaults. */
  categoryColors?: Partial<Record<string, string>>;
  tabColors?: Partial<Record<TabColorId, string>>;
  /** Handwritten font for card text. Off by default (D-034). */
  handwriting?: boolean;
}

export interface Theme {
  categories: Record<BuiltInCategoryId, Swatch> & Record<string, Swatch>;
  tabs: Record<TabColorId, Swatch>;
  handwriting: boolean;
}

/** How much of the card color goes into its skipped gray (D-095). */
const SKIP_TINT = 0.3;

/** Derives the full swatch from one base (paper) color. */
export function swatchFromBase(base: string): Swatch {
  const edge = adjust(base, -9, -20);
  const metric = adjust(base, -17, -15);
  const skip = mix(neutrals.skip, base, SKIP_TINT);
  const ink = contrastRatio(base, neutrals.ink) >= 7 ? neutrals.ink : '#000000';
  return { paper: base.toLowerCase(), edge, metric, skip, ink };
}

function pickColor(candidate: string | undefined, fallback: string): string {
  return candidate !== undefined && isHexColor(candidate) ? candidate : fallback;
}

export function createTheme(settings: ThemeSettings = {}): Theme {
  const categoryColors = settings.categoryColors ?? {};
  const categories: Record<string, Swatch> = {};
  for (const id of BUILT_IN_CATEGORY_IDS) {
    categories[id] = swatchFromBase(pickColor(categoryColors[id], defaultCategoryColors[id]));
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
    categories: categories as Theme['categories'],
    tabs,
    handwriting: settings.handwriting ?? false,
  };
}

/** The swatch for a category, falling back to the one-time (white) card for unknown ids. */
export function categorySwatch(theme: Theme, categoryId: string): Swatch {
  return theme.categories[categoryId] ?? theme.categories.oneTime;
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
  return vars;
}
