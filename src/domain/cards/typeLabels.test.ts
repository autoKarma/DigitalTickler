import { describe, expect, it } from 'vitest';
import { typeAbbreviations } from './typeLabels';

const BUILT_IN = ['Daily', 'Recurring', 'One-time', 'Idea', 'Project'];

describe('typeAbbreviations (short type labels on a phone, part 7.5, D-161)', () => {
  it('gives the built-in types one letter each', () => {
    expect(typeAbbreviations(BUILT_IN)).toEqual(['D', 'R', 'O', 'I', 'P']);
  });

  it('gives types that share a first letter two letters', () => {
    expect(typeAbbreviations([...BUILT_IN, 'Pets'])).toEqual(['D', 'R', 'O', 'I', 'Pr', 'Pe']);
  });

  it('uses the initials of a name with several words', () => {
    expect(typeAbbreviations([...BUILT_IN, 'Dog walks'])).toEqual(['Da', 'R', 'O', 'I', 'P', 'DW']);
  });

  it('ignores case when telling labels apart, and capitalizes the first letter', () => {
    expect(typeAbbreviations(['garden', 'Gifts'])).toEqual(['Ga', 'Gi']);
    expect(typeAbbreviations(['errands'])).toEqual(['E']);
  });

  it('goes to three letters when two are shared', () => {
    expect(typeAbbreviations(['Prayer', 'Project'])).toEqual(['Pra', 'Pro']);
  });

  it('skips leading spaces and symbols', () => {
    expect(typeAbbreviations(['  ★ Health', 'Daily'])).toEqual(['H', 'D']);
  });

  it('falls back to the whole name when nothing short tells them apart', () => {
    expect(typeAbbreviations(['Work', 'Workout'])).toEqual(['Work', 'Worko']);
    expect(typeAbbreviations(['Same', 'same'])).toEqual(['Same', 'same']);
  });

  it('handles no types, and a name with no letters', () => {
    expect(typeAbbreviations([])).toEqual([]);
    expect(typeAbbreviations(['123', 'Daily'])).toEqual(['1', 'D']);
    expect(typeAbbreviations(['!!!'])).toEqual(['!!!']);
  });
});
