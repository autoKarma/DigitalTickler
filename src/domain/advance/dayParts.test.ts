import { describe, expect, it } from 'vitest';
import { compareSpots, remembersSpot, spotOnTable, type TableSpot } from './dayParts';

const item = (dayPart: TableSpot['part'] | null = null, dayPlace: number | null = null) => ({
  id: 'x',
  dayPart,
  dayPlace,
});

describe('spotOnTable (D-182)', () => {
  it('starts in the middle area, at the end, with nothing remembered or moved', () => {
    expect(spotOnTable(item(), true, {})).toEqual({ part: 'afternoon', place: null });
  });

  it('uses the remembered spot of a card that remembers it', () => {
    expect(spotOnTable(item('morning', 2), true, {})).toEqual({ part: 'morning', place: 2 });
  });

  it('ignores a remembered spot on a card that is moved for the day only', () => {
    expect(spotOnTable(item('morning', 2), false, {})).toEqual({
      part: 'afternoon',
      place: null,
    });
  });

  it('puts today’s move first', () => {
    const evening = { part: 'evening' as const, place: 1 };
    expect(spotOnTable(item('morning', 2), true, { x: evening })).toBe(evening);
    expect(spotOnTable(item(), false, { x: evening })).toBe(evening);
  });
});

describe('remembersSpot', () => {
  it('is true for daily and recurring cards only', () => {
    expect(remembersSpot('daily')).toBe(true);
    expect(remembersSpot('recurring')).toBe(true);
    expect(remembersSpot('oneTime')).toBe(false);
    expect(remembersSpot('idea')).toBe(false);
    expect(remembersSpot('project')).toBe(false);
    expect(remembersSpot(undefined)).toBe(false);
  });
});

describe('compareSpots', () => {
  const spot = (part: TableSpot['part'], place: number | null): TableSpot => ({ part, place });

  it('orders by area: morning, afternoon, evening', () => {
    const sorted = [spot('evening', 1), spot('morning', 9), spot('afternoon', 1)].sort(
      compareSpots,
    );
    expect(sorted.map((s) => s.part)).toEqual(['morning', 'afternoon', 'evening']);
  });

  it('orders by place inside an area, with no place last', () => {
    const sorted = [spot('morning', null), spot('morning', 3), spot('morning', 1)].sort(
      compareSpots,
    );
    expect(sorted.map((s) => s.place)).toEqual([1, 3, null]);
    expect(compareSpots(spot('morning', null), spot('morning', null))).toBe(0);
    expect(compareSpots(spot('morning', 2), spot('morning', 2))).toBe(0);
  });
});
