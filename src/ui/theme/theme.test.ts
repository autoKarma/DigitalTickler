import { describe, expect, it } from 'vitest';
import { contrastRatio, hexToRgb, relativeLuminance, rgbToHsl } from '@ui/tokens/color';
import {
  broadCardColors,
  cardColorPresets,
  defaultCategoryColors,
  defaultTabColors,
  neutrals,
} from '@ui/tokens/palette';
import { fontFamily } from '@ui/tokens/tokens';
import {
  cardSwatch,
  categorySwatch,
  createTheme,
  skipGray,
  swatchFromBase,
  swatchVars,
  themeCssVars,
  typeSwatch,
} from './theme';

describe('swatchFromBase', () => {
  it('keeps the base as the paper and derives a darker edge and an even darker metric color', () => {
    const swatch = swatchFromBase('#F9D5DF');
    expect(swatch.paper).toBe('#f9d5df');
    expect(relativeLuminance(swatch.edge)).toBeLessThan(relativeLuminance(swatch.paper));
    expect(relativeLuminance(swatch.metric)).toBeLessThan(relativeLuminance(swatch.edge));
  });

  it('derives a skipped gray tuned to the card color, so it reads gray on it (D-095, D-097)', () => {
    const pink = hexToRgb(swatchFromBase('#f9d5df').skip);
    const blue = hexToRgb(swatchFromBase('#d4e5f7').skip);
    // Warm on pink (red over green over blue: no blue cast), cool on blue.
    expect(pink.r).toBeGreaterThan(pink.g);
    expect(pink.g).toBeGreaterThanOrEqual(pink.b);
    expect(blue.b).toBeGreaterThan(blue.r);
    // Close to the grays picked by eye for the built-in pink and blue.
    const near = (a: string, b: string) => {
      const [x, y] = [hexToRgb(a), hexToRgb(b)];
      return Math.max(Math.abs(x.r - y.r), Math.abs(x.g - y.g), Math.abs(x.b - y.b));
    };
    expect(near(skipGray('#f9d5df'), '#d3cbca')).toBeLessThanOrEqual(2);
    expect(near(skipGray('#d4e5f7'), '#c6ccd2')).toBeLessThanOrEqual(2);
    // Light papers still get a gray that shows.
    expect(rgbToHsl(hexToRgb(skipGray('#fffdf8'))).l).toBeLessThanOrEqual(82.5);
    // Still a gray: low saturation, and darker than the paper so it shows.
    for (const base of [...Object.values(defaultCategoryColors)]) {
      const skip = swatchFromBase(base).skip;
      expect(rgbToHsl(hexToRgb(skip)).s).toBeLessThan(35);
      expect(relativeLuminance(skip)).toBeLessThan(relativeLuminance(base));
    }
  });

  it('takes a given skip color over the derived one', () => {
    expect(swatchFromBase('#f9d5df', '#123456').skip).toBe('#123456');
  });

  it('uses the standard ink on pastels and black on darker custom colors', () => {
    expect(swatchFromBase('#f9d5df').ink).toBe(neutrals.ink);
    expect(swatchFromBase('#8899aa').ink).toBe('#000000');
  });
});

describe('createTheme', () => {
  const theme = createTheme();

  it('uses the pastel defaults for every built-in category and tab', () => {
    for (const [id, color] of Object.entries(defaultCategoryColors)) {
      expect(categorySwatch(theme, id).paper).toBe(color);
    }
    for (const [id, color] of Object.entries(defaultTabColors)) {
      expect(theme.tabs[id as keyof typeof defaultTabColors].paper).toBe(color);
    }
  });

  it('gives every default card and tab text contrast of at least 7:1 (WCAG AAA)', () => {
    for (const swatch of [...Object.values(theme.categories), ...Object.values(theme.tabs)]) {
      expect(contrastRatio(swatch.paper, swatch.ink)).toBeGreaterThanOrEqual(7);
    }
  });

  it('uses the skipped grays picked for the default pink and blue, and derives the rest (D-097)', () => {
    expect(theme.categories.daily.skip).toBe('#d3cbca');
    expect(theme.categories.recurring.skip).toBe('#c6ccd2');
    expect(theme.categories.idea.skip).toBe(skipGray(defaultCategoryColors.idea));
    const custom = createTheme({ categoryColors: { daily: '#f4c2c2' } });
    expect(custom.categories.daily.skip).toBe(skipGray('#f4c2c2'));
  });

  it('keeps the daily and recurring "completed" colors distinct from the skip gray', () => {
    for (const id of ['daily', 'recurring'] as const) {
      expect(theme.categories[id].metric).not.toBe(neutrals.skip);
      expect(
        contrastRatio(theme.categories[id].metric, theme.categories[id].paper),
      ).toBeGreaterThan(1.4);
    }
  });

  it('has the handwritten font off by default', () => {
    expect(theme.handwriting).toBe(false);
  });

  it('applies user colors, adds custom categories and ignores invalid colors', () => {
    const custom = createTheme({
      categoryColors: { daily: '#ffe0e0', errand: '#e0f0ff', idea: 'not-a-color', broken: 'nope' },
      tabColors: { archive: '#eeddff', day: 'pinkish' },
      handwriting: true,
    });
    expect(custom.categories.daily.paper).toBe('#ffe0e0');
    expect(categorySwatch(custom, 'errand').paper).toBe('#e0f0ff');
    expect(custom.categories.idea.paper).toBe(defaultCategoryColors.idea);
    expect(custom.categories.broken).toBeUndefined();
    expect(custom.tabs.archive.paper).toBe('#eeddff');
    expect(custom.tabs.day.paper).toBe(defaultTabColors.day);
    expect(custom.handwriting).toBe(true);
  });

  it('falls back to the one-time (white) swatch for an unknown category', () => {
    expect(categorySwatch(theme, 'nope')).toEqual(theme.categories.oneTime);
  });
});

describe('card colors (part 7.2d, D-141)', () => {
  const theme = createTheme();

  it('36 distinct named chips: 12 pastels, then 24 bolder (D-143)', () => {
    expect(cardColorPresets).toHaveLength(36);
    expect(new Set(cardColorPresets.map((p) => p.color)).size).toBe(36);
    expect(new Set(cardColorPresets.map((p) => p.name)).size).toBe(36);
    for (const { color } of cardColorPresets.slice(0, 12)) {
      expect(swatchFromBase(color).ink).not.toBe('#ffffff');
    }
  });

  it('every chip’s text, completed and skipped squares show on its paper', () => {
    for (const { name, color } of cardColorPresets) {
      const swatch = swatchFromBase(color);
      // Comfortably past AA (4.5), so no chip is borderline (D-144).
      expect(contrastRatio(swatch.paper, swatch.ink), name).toBeGreaterThanOrEqual(5);
      expect(contrastRatio(swatch.paper, swatch.metric), name).toBeGreaterThan(1.2);
      expect(contrastRatio(swatch.paper, swatch.skip), name).toBeGreaterThan(1.1);
    }
  });

  it('white text on the darker bolder colors, with lighter squares', () => {
    const indigo = swatchFromBase('#5359b8');
    expect(indigo.ink).toBe('#ffffff');
    expect(relativeLuminance(indigo.metric)).toBeGreaterThan(relativeLuminance(indigo.paper));
    expect(relativeLuminance(indigo.skip)).toBeGreaterThan(relativeLuminance(indigo.paper));
  });

  it('cardSwatch: the card’s own color, else its type’s', () => {
    expect(cardSwatch(theme, { categoryId: 'idea', color: null })).toBe(theme.categories.idea);
    expect(cardSwatch(theme, { categoryId: 'idea' })).toBe(theme.categories.idea);
    expect(cardSwatch(theme, { categoryId: 'idea', color: 'oops' })).toBe(theme.categories.idea);
    const own = cardSwatch(theme, { categoryId: 'idea', color: '#cdeee2' });
    expect(own).toEqual(swatchFromBase('#cdeee2'));
    expect(cardSwatch(theme, { categoryId: 'daily', color: '#cdeee2' })).toBe(own);
  });
});

describe('CSS variables', () => {
  it('exposes tokens, neutrals, category and tab swatches with kebab-case names', () => {
    const vars = themeCssVars(createTheme());
    expect(vars['--space-4']).toBe('16px');
    expect(vars['--color-table']).toBe(neutrals.table);
    expect(vars['--color-table-past']).toBe(neutrals.tablePast);
    expect(vars['--color-ink-muted']).toBe(neutrals.inkMuted);
    expect(vars['--cat-one-time-paper']).toBe(defaultCategoryColors.oneTime);
    expect(vars['--cat-daily-metric']).toMatch(/^#[0-9a-f]{6}$/);
    expect(vars['--tab-archive-paper']).toBe(defaultTabColors.archive);
    expect(vars['--card-aspect']).toBe(String(5 / 3));
    expect(vars['--duration-base']).toBe('220ms');
  });

  it('switches the card font with the handwriting setting', () => {
    expect(themeCssVars(createTheme())['--font-card']).toBe(fontFamily.sans);
    expect(themeCssVars(createTheme({ handwriting: true }))['--font-card']).toBe(fontFamily.hand);
  });

  it('scales card text with the font size setting, clamped to 75–200%', () => {
    expect(themeCssVars(createTheme())['--card-text-scale']).toBe('1');
    expect(themeCssVars(createTheme({ fontScale: 1.25 }))['--card-text-scale']).toBe('1.25');
    expect(themeCssVars(createTheme({ fontScale: 5 }))['--card-text-scale']).toBe('2');
    expect(themeCssVars(createTheme({ fontScale: 0.1 }))['--card-text-scale']).toBe('0.75');
    expect(themeCssVars(createTheme({ fontScale: Number.NaN }))['--card-text-scale']).toBe('1');
  });

  it('maps a swatch to the local --swatch-* variables components read', () => {
    expect(swatchVars(swatchFromBase('#d4e5f7'))).toMatchObject({
      '--swatch-paper': '#d4e5f7',
      '--swatch-ink': neutrals.ink,
    });
  });
});

describe('Daily / Weekly / Monthly colors (D-174)', () => {
  const broad = createTheme({ mode: 'broad' });

  it('daily cards are yellow and ideas lavender in that mode only', () => {
    expect(broad.categories.daily.paper).toBe(broadCardColors.daily);
    expect(broad.categories.idea.paper).toBe(broadCardColors.idea);
    expect(broad.categories.recurring.paper).toBe(defaultCategoryColors.recurring);
    const other = createTheme({ mode: 'classic' });
    expect(other.categories.daily.paper).toBe(defaultCategoryColors.daily);
    expect(other.categories.idea.paper).toBe(defaultCategoryColors.idea);
    expect(createTheme().mode).toBe('daysSeasons');
  });

  it('a color the user chose for a type still wins', () => {
    const theme = createTheme({ mode: 'broad', categoryColors: { daily: '#ffccdd' } });
    expect(theme.categories.daily.paper).toBe('#ffccdd');
  });

  it('Weekly cards are blue and Monthly cards white', () => {
    expect(typeSwatch(broad, { categoryId: 'recurring', tabId: 'weekly' }).paper).toBe(
      broadCardColors.weekly,
    );
    expect(typeSwatch(broad, { categoryId: 'recurring', tabId: 'monthly' }).paper).toBe(
      broadCardColors.monthly,
    );
    expect(typeSwatch(broad, { categoryId: 'recurring', tabId: null }).paper).toBe(
      defaultCategoryColors.recurring,
    );
    expect(typeSwatch(broad, { categoryId: 'oneTime', tabId: 'weekly' }).paper).toBe(
      defaultCategoryColors.oneTime,
    );
  });

  it('only in that mode, and a card’s own color wins', () => {
    const other = createTheme();
    expect(cardSwatch(other, { categoryId: 'recurring', tabId: 'monthly' }).paper).toBe(
      defaultCategoryColors.recurring,
    );
    expect(
      cardSwatch(broad, { categoryId: 'recurring', tabId: 'monthly', color: '#aabbcc' }).paper,
    ).toBe('#aabbcc');
  });

  it('has a yellow Daily tab, a blue Weekly tab and a white Monthly tab', () => {
    expect(broad.tabs.daily.paper).toBe(defaultTabColors.daily);
    expect(broad.tabs.weekly.paper).toBe(defaultTabColors.weekly);
    expect(broad.tabs.monthly.paper).toBe(defaultTabColors.monthly);
  });
});
