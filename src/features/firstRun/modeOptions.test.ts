import { describe, expect, it } from 'vitest';
import { MODE_OPTIONS } from './modeOptions';

describe('MODE_OPTIONS', () => {
  it('runs from the most general layout to the most granular', () => {
    expect(MODE_OPTIONS.map((o) => [o.id, o.detail, o.sampleTabs.length])).toEqual([
      ['broad', 'simplest', 3],
      ['daysSeasons', 'balanced', 15],
      ['classic', 'most detailed', 43],
    ]);
  });

  it('colors day tabs pink and later tabs blue, and Daily / Weekly / Monthly yellow, blue and white (D-174)', () => {
    const colors = (id: string) =>
      MODE_OPTIONS.find((o) => o.id === id)?.sampleTabs.map((t) => t.colorId);
    expect(colors('broad')).toEqual(['daily', 'weekly', 'monthly']);
    expect(colors('daysSeasons')?.filter((c) => c === 'day')).toHaveLength(7);
    expect(colors('classic')?.filter((c) => c === 'day')).toHaveLength(31);
    expect(colors('classic')?.filter((c) => c === 'future')).toHaveLength(12);
  });
});
