import { describe, expect, it } from 'vitest';
import {
  adjust,
  mix,
  contrastRatio,
  hexToRgb,
  hslToRgb,
  isHexColor,
  relativeLuminance,
  rgbToHex,
  rgbToHsl,
} from './color';

describe('hex parsing', () => {
  it('parses six-digit and three-digit hex, with or without #', () => {
    expect(hexToRgb('#ff8000')).toEqual({ r: 255, g: 128, b: 0 });
    expect(hexToRgb('0a0B0c')).toEqual({ r: 10, g: 11, b: 12 });
    expect(hexToRgb('#fc0')).toEqual({ r: 255, g: 204, b: 0 });
  });

  it('rejects anything that is not a hex color', () => {
    expect(() => hexToRgb('pink')).toThrow('Not a hex color');
    expect(() => hexToRgb('#12345')).toThrow();
    expect(isHexColor('#abc')).toBe(true);
    expect(isHexColor('rgb(0,0,0)')).toBe(false);
  });

  it('formats rgb back to lowercase hex, clamping out-of-range channels', () => {
    expect(rgbToHex({ r: 255, g: 128, b: 0 })).toBe('#ff8000');
    expect(rgbToHex({ r: 300, g: -4, b: 12.4 })).toBe('#ff000c');
  });
});

describe('hsl conversion', () => {
  it.each(['#000000', '#ffffff', '#ff0000', '#00ff00', '#0000ff', '#f8d4de', '#d3e4f7', '#7a6f2b'])(
    'round-trips %s',
    (hex) => {
      expect(rgbToHex(hslToRgb(rgbToHsl(hexToRgb(hex))))).toBe(hex);
    },
  );

  it('reports grays as zero saturation', () => {
    expect(rgbToHsl(hexToRgb('#808080'))).toMatchObject({ h: 0, s: 0 });
  });

  it('wraps hue outside 0–360', () => {
    expect(rgbToHex(hslToRgb({ h: 360, s: 100, l: 50 }))).toBe('#ff0000');
    expect(rgbToHex(hslToRgb({ h: -120, s: 100, l: 50 }))).toBe('#0000ff');
  });
});

describe('adjust', () => {
  it('darkens and lightens by lightness points', () => {
    const base = '#f8d4de';
    expect(relativeLuminance(adjust(base, -15))).toBeLessThan(relativeLuminance(base));
    expect(relativeLuminance(adjust(base, 5))).toBeGreaterThan(relativeLuminance(base));
  });

  it('clamps at black and white', () => {
    expect(adjust('#333333', -90)).toBe('#000000');
    expect(adjust('#cccccc', 90)).toBe('#ffffff');
  });

  it('keeps the hue when darkening', () => {
    const before = rgbToHsl(hexToRgb('#d3e4f7'));
    const after = rgbToHsl(hexToRgb(adjust('#d3e4f7', -20, 10)));
    expect(after.h).toBeCloseTo(before.h, 0);
    expect(after.s).toBeGreaterThan(before.s);
  });
});

describe('mix', () => {
  it('blends two colors by weight', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000');
    expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#D0D0D0', '#f0d0e0', 0.25)).toBe('#d8d0d4');
  });

  it('clamps the weight', () => {
    expect(mix('#000000', '#ffffff', -1)).toBe('#000000');
    expect(mix('#000000', '#ffffff', 2)).toBe('#ffffff');
  });
});

describe('contrast', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });
});
