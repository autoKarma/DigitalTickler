import { describe, expect, it } from 'vitest';
import { latest, stripCapacity } from './fit';

describe('stripCapacity', () => {
  it('fits whole squares in two rows', () => {
    // 16 squares of 6px with 2px gaps take 126px.
    expect(stripCapacity({ width: 126, square: 6, gap: 2 })).toBe(32);
    expect(stripCapacity({ width: 125.9, square: 6, gap: 2 })).toBe(30);
    expect(stripCapacity({ width: 126, square: 6, gap: 2, rows: 1 })).toBe(16);
  });

  it('keeps at least one square per row', () => {
    expect(stripCapacity({ width: 3, square: 6, gap: 2 })).toBe(2);
  });

  it('shows everything until something is measured', () => {
    expect(stripCapacity({ width: 0, square: 6, gap: 2 })).toBe(Infinity);
    expect(stripCapacity({ width: 100, square: 0, gap: 2 })).toBe(Infinity);
    expect(stripCapacity({ width: NaN, square: 6, gap: 2 })).toBe(Infinity);
  });
});

describe('latest', () => {
  it('drops the oldest items that do not fit', () => {
    expect(latest([1, 2, 3, 4], 2)).toEqual([3, 4]);
    const all = [1, 2];
    expect(latest(all, 2)).toBe(all);
    expect(latest(all, Infinity)).toBe(all);
  });
});
