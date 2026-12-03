import { describe, expect, it } from 'vitest';
import { fitCards } from './fit';

const aspect = 5 / 3;

describe('fitCards', () => {
  it('fits 8 cards on a phone as 4 rows of 2, limited by the width', () => {
    const fit = fitCards({ width: 358, height: 620, count: 8, gap: 12, aspect });
    expect(fit.columns).toBe(2);
    expect(fit.cardWidth).toBeCloseTo((358 - 12) / 2);
    // 4 rows fit in the height.
    expect(4 * (fit.cardWidth / aspect) + 3 * 12).toBeLessThanOrEqual(620);
  });

  it('uses more columns on a wide, short screen', () => {
    const fit = fitCards({ width: 1200, height: 560, count: 8, gap: 16, aspect });
    expect(fit.columns).toBeGreaterThanOrEqual(3);
    const rows = Math.ceil(8 / fit.columns);
    expect(rows * (fit.cardWidth / aspect) + (rows - 1) * 16).toBeLessThanOrEqual(560 + 0.01);
    expect(fit.columns * fit.cardWidth + (fit.columns - 1) * 16).toBeLessThanOrEqual(1200 + 0.01);
  });

  it('shrinks cards so all of them fit when the screen is short', () => {
    const fit = fitCards({ width: 358, height: 300, count: 8, gap: 12, aspect, minWidth: 60 });
    const rows = Math.ceil(8 / fit.columns);
    expect(rows * (fit.cardWidth / aspect) + (rows - 1) * 12).toBeLessThanOrEqual(300 + 0.01);
  });

  it('never makes cards smaller than the minimum; the rest scrolls instead', () => {
    const fit = fitCards({ width: 358, height: 100, count: 8, gap: 12, aspect, minWidth: 140 });
    expect(fit.cardWidth).toBe(140);
    expect(fit.columns).toBe(2);
  });

  it('never makes cards wider than the maximum', () => {
    const fit = fitCards({ width: 2000, height: 2000, count: 1, gap: 16, aspect, maxWidth: 420 });
    expect(fit.cardWidth).toBe(420);
  });

  it('keeps cards at least 150 px wide by default', () => {
    expect(fitCards({ width: 358, height: 300, count: 8, gap: 12, aspect }).cardWidth).toBe(150);
  });

  it('handles one card and nothing measured yet', () => {
    expect(fitCards({ width: 358, height: 620, count: 1, gap: 12, aspect }).columns).toBe(1);
    const unmeasured = fitCards({ width: 0, height: 0, count: 8, gap: 12, aspect, minWidth: 140 });
    expect(unmeasured.cardWidth).toBe(140);
    expect(unmeasured.columns).toBe(1);
  });
});
