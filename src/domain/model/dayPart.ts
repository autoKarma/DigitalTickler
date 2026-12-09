/**
 * Morning, afternoon and evening on the Today table (WISHLIST "Added later" 2; part 11.4,
 * D-149–D-151, D-182): three areas, so the cards lie in the order of the day.
 */

export const DAY_PARTS = ['morning', 'afternoon', 'evening'] as const;
export type DayPart = (typeof DAY_PARTS)[number];

/** Where a card with no area of its own lies: the middle area (D-150, D-151). */
export const DEFAULT_DAY_PART: DayPart = 'afternoon';

/** What the user calls the three areas (renamable in Settings, D-182). */
export type DayPartNames = Record<DayPart, string>;

export function defaultDayPartNames(): DayPartNames {
  return { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' };
}

export function isDayPart(value: unknown): value is DayPart {
  return typeof value === 'string' && (DAY_PARTS as readonly string[]).includes(value);
}

/** Every area has a name with some text in it. */
export function dayPartNamesValid(names: unknown): names is DayPartNames {
  if (typeof names !== 'object' || names === null) return false;
  const record = names as Record<string, unknown>;
  return DAY_PARTS.every((part) => {
    const name = record[part];
    return typeof name === 'string' && name.trim() !== '';
  });
}

/**
 * A remembered spot on the table (a repeating card's or a routine's `dayPart` and
 * `dayPlace`): no area, or an area with an optional place inside it (a finite number).
 */
export function tablePlaceValid(part: unknown, place: unknown): boolean {
  if (part === null) return place === null;
  if (!isDayPart(part)) return false;
  return place === null || (typeof place === 'number' && Number.isFinite(place));
}
