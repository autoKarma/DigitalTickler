import { describe, expect, it } from 'vitest';
import { routineText } from './routineCardSize';

describe('routineText (D-108, D-148)', () => {
  it('keeps the sizes of their own whatever the card text size', () => {
    expect(routineText('small', 1.5)).toEqual({ line: 26, font: 0.8125 });
    expect(routineText('medium', 0.75)).toEqual({ line: 32, font: 0.9375 });
    expect(routineText('large', 2)).toEqual({ line: 40, font: 1.1875 });
  });

  it('follows the card text size, medium at 100%', () => {
    expect(routineText('asCards', 1)).toEqual(routineText('medium', 1));
    expect(routineText('asCards', 1.5)).toEqual({ line: 48, font: 1.4063 });
    expect(routineText('asCards', 0.75)).toEqual({ line: 24, font: 0.7031 });
  });

  it('treats a broken scale as 100%', () => {
    expect(routineText('asCards', Number.NaN)).toEqual(routineText('medium', 1));
  });
});
