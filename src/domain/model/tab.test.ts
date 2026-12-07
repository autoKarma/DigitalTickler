import { describe, expect, it } from 'vitest';
import { isModeId, isTabColorId, MODE_IDS, TAB_COLOR_IDS } from './tab';

describe('tab constants', () => {
  it('has the three tab colors, the Daily / Weekly / Monthly tab colors, and the three modes (WL 4, 5; D-174)', () => {
    expect(TAB_COLOR_IDS).toEqual(['day', 'daily', 'weekly', 'monthly', 'future', 'archive']);
    expect(MODE_IDS).toEqual(['daysSeasons', 'classic', 'broad']);
  });

  it('recognizes valid ids only', () => {
    expect(isTabColorId('future')).toBe(true);
    expect(isTabColorId('green')).toBe(false);
    expect(isModeId('classic')).toBe(true);
    expect(isModeId('daily')).toBe(false);
  });
});
