import { describe, expect, it } from 'vitest';
import { contrastRatio, hexToRgb, rgbToHex } from '@ui/tokens/color';
import {
  broadCardColors,
  cardColorPresets,
  defaultCategoryColors,
  defaultTabColors,
  neutrals,
} from '@ui/tokens/palette';
import { swatchFromBase } from './theme';

/**
 * Readable colors (11.3, D-181): WCAG 2.1 AA asks for 4.5:1 for text and 3:1 for focus
 * outlines and other parts of controls.
 */
const TEXT = 4.5;
const NON_TEXT = 3;

/** `fg` laid over `bg` at `alpha` (text faded with CSS opacity). */
function over(fg: string, bg: string, alpha: number): string {
  const a = hexToRgb(fg);
  const b = hexToRgb(bg);
  const mix = (x: number, y: number) => Math.round(x * alpha + y * (1 - alpha));
  return rgbToHex({ r: mix(a.r, b.r), g: mix(a.g, b.g), b: mix(a.b, b.b) });
}

const pageBackgrounds = {
  table: neutrals.table,
  'morning area': neutrals.tableMorning,
  'afternoon area': neutrals.tableAfternoon,
  'evening area': neutrals.tableEvening,
  'morning bar': neutrals.tableMorningBar,
  'afternoon bar': neutrals.tableAfternoonBar,
  'evening bar': neutrals.tableEveningBar,
  tablePast: neutrals.tablePast,
  surface: neutrals.surface,
};
const pastels = {
  ...defaultCategoryColors,
  ...Object.fromEntries(Object.entries(broadCardColors).map(([k, v]) => [`broad ${k}`, v])),
};
const everyPaper = {
  ...pastels,
  ...Object.fromEntries(Object.entries(defaultTabColors).map(([k, v]) => [`tab ${k}`, v])),
  ...Object.fromEntries(cardColorPresets.map(({ name, color }) => [name, color])),
};

describe('readable colors (WCAG AA)', () => {
  it.each(Object.entries(pageBackgrounds))('text and muted text on the %s', (_, bg) => {
    expect(contrastRatio(neutrals.ink, bg)).toBeGreaterThanOrEqual(TEXT);
    expect(contrastRatio(neutrals.inkMuted, bg)).toBeGreaterThanOrEqual(TEXT);
    expect(contrastRatio(neutrals.danger, bg)).toBeGreaterThanOrEqual(TEXT);
  });

  it.each(Object.entries(pastels))(
    'muted text (labels and hints in the card editor) on a %s card',
    (_, paper) => {
      expect(contrastRatio(neutrals.inkMuted, paper)).toBeGreaterThanOrEqual(TEXT);
    },
  );

  it.each(Object.entries(everyPaper))('a card’s text and its quieter text on %s', (_, paper) => {
    const { ink, label, soft } = swatchFromBase(paper);
    expect(contrastRatio(ink, paper)).toBeGreaterThanOrEqual(TEXT);
    // The type label, the zone and the metrics count.
    expect(contrastRatio(label, paper)).toBeGreaterThanOrEqual(TEXT);
    expect(contrastRatio(soft, paper)).toBeGreaterThanOrEqual(TEXT);
  });

  it.each(Object.entries(pastels))(
    'quieter text on a %s card looks as before: ink at 80% and 70%',
    (_, paper) => {
      const { ink, label, soft } = swatchFromBase(paper);
      expect(label).toBe(over(ink, paper, 0.8));
      expect(soft).toBe(over(ink, paper, 0.7));
    },
  );

  it.each(Object.entries({ ...pageBackgrounds, ...pastels }))(
    'the focus outline shows on the %s',
    (_, bg) => {
      expect(contrastRatio(neutrals.focus, bg)).toBeGreaterThanOrEqual(NON_TEXT);
    },
  );
});
