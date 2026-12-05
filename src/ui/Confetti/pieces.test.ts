import { describe, expect, it } from 'vitest';
import { advancePieces, makePieces } from './pieces';

const fixed = () => 0.5;

describe('confetti pieces (part 6.5)', () => {
  it('makes as many pieces as asked, in the given colors, below the screen', () => {
    const pieces = makePieces(6, 400, 800, ['#f00', '#0f0'], fixed);
    expect(pieces).toHaveLength(6);
    expect(pieces.map((p) => p.color)).toEqual(['#f00', '#0f0', '#f00', '#0f0', '#f00', '#0f0']);
    expect(pieces.every((p) => p.y > 800 && p.vy < 0)).toBe(true);
    // From the left, the middle and the right.
    expect(pieces.slice(0, 3).map((p) => p.x)).toEqual([60, 200, 340]);
  });

  it('flies up, then falls back down', () => {
    let pieces = makePieces(1, 400, 800, ['#f00'], fixed);
    const start = pieces[0]?.y ?? 0;
    pieces = advancePieces(pieces, 0.3);
    expect(pieces[0]?.y).toBeLessThan(start);
    const top = pieces[0]?.y ?? 0;
    for (let i = 0; i < 20; i += 1) pieces = advancePieces(pieces, 0.1);
    expect(pieces[0]?.y).toBeGreaterThan(top);
  });

  it('spins, and copes with no colors', () => {
    const [p] = makePieces(1, 100, 100, [], () => 0.9);
    const [q] = advancePieces(p ? [p] : [], 1);
    expect(q?.angle).not.toBe(p?.angle);
    expect(p?.color).toBe('#f2c94c');
  });
});
