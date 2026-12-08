import { describe, expect, it } from 'vitest';
import {
  DAY_PARTS,
  DEFAULT_DAY_PART,
  dayPartNamesValid,
  defaultDayPartNames,
  isDayPart,
  tablePlaceValid,
} from './dayPart';

describe('day parts (D-182)', () => {
  it('are morning, afternoon and evening, in that order; cards start in the middle', () => {
    expect(DAY_PARTS).toEqual(['morning', 'afternoon', 'evening']);
    expect(DEFAULT_DAY_PART).toBe('afternoon');
    expect(defaultDayPartNames()).toEqual({
      morning: 'Morning',
      afternoon: 'Afternoon',
      evening: 'Evening',
    });
  });

  it('knows a day part when it sees one', () => {
    expect(isDayPart('evening')).toBe(true);
    expect(isDayPart('night')).toBe(false);
    expect(isDayPart(null)).toBe(false);
  });

  it('accepts names with some text, and nothing else', () => {
    expect(dayPartNamesValid(defaultDayPartNames())).toBe(true);
    expect(dayPartNamesValid({ morning: 'Before work', afternoon: 'Work', evening: 'Home' })).toBe(
      true,
    );
    expect(dayPartNamesValid({ morning: ' ', afternoon: 'Work', evening: 'Home' })).toBe(false);
    expect(dayPartNamesValid({ morning: 'A', afternoon: 'B' })).toBe(false);
    expect(dayPartNamesValid({ morning: 'A', afternoon: 'B', evening: 3 })).toBe(false);
    expect(dayPartNamesValid(null)).toBe(false);
  });

  it('checks a remembered spot: an area, and a place only with an area', () => {
    expect(tablePlaceValid(null, null)).toBe(true);
    expect(tablePlaceValid('morning', null)).toBe(true);
    expect(tablePlaceValid('morning', 2)).toBe(true);
    expect(tablePlaceValid('morning', 1.5)).toBe(true);
    expect(tablePlaceValid(null, 2)).toBe(false);
    expect(tablePlaceValid('noon', null)).toBe(false);
    expect(tablePlaceValid('evening', Number.NaN)).toBe(false);
    expect(tablePlaceValid('evening', Infinity)).toBe(false);
  });
});
