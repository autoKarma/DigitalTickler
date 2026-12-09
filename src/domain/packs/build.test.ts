import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import { cardProblems } from '../model/card';
import { sequentialIds, type ModelContext } from '../model/ids';
import { localDate as d } from '../model/localDate';
import { routineProblems } from '../model/routine';
import { zoneProblems } from '../model/zone';
import { placeCard } from '../advance/placement';
import { tabLayout, type TabSettings } from '../tabs/engine';
import { STARTER_PACKS, starterPack, type WeekPack } from './content';
import {
  addsMealPlan,
  buildPack,
  defaultChoices,
  mealPlanLines,
  pickedCount,
  zoneTaskKey,
} from './build';

const SETTINGS: TabSettings = { mode: 'daysSeasons', weekStartsOn: 0, showMonthTabs: false };
// Thursday, Dec 3 2026.
const TODAY = d('2026-12-03');
const ctx = (): ModelContext => ({
  clock: fixedClock('2026-12-03T12:00:00Z'),
  newId: sequentialIds('p'),
});
const NONE = { routineNames: [], zoneNames: [] };

describe('the starter packs (D-187)', () => {
  it('each have unique keys, and the four packs in order', () => {
    expect(STARTER_PACKS.map((p) => p.id)).toEqual(['morning', 'evening', 'rooms', 'week']);
    for (const pack of STARTER_PACKS) {
      const keys = [...defaultChoices(pack, NONE).picked];
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys.length).toBeGreaterThan(0);
    }
    expect(() => starterPack('nope' as never)).toThrow(RangeError);
  });
});

describe('defaultChoices', () => {
  it('picks everything, with the suggested days and meals', () => {
    const week = starterPack('week') as WeekPack;
    const choices = defaultChoices(week, NONE);
    expect(pickedCount(week, choices)).toBe(5);
    expect(choices.days).toMatchObject({ laundry: 1, groceries: 6, free: 0 });
    expect(choices.meals).toHaveLength(7);
    expect(addsMealPlan(week, choices)).toBe(true);
    expect(defaultChoices(starterPack('morning'), NONE).meals).toBeNull();
  });

  it('leaves out a routine or zone the user already has by that name', () => {
    const existing = { routineNames: ['  up AND dressed '], zoneNames: ['kitchen'] };
    expect(
      pickedCount(starterPack('morning'), defaultChoices(starterPack('morning'), existing)),
    ).toBe(0);
    expect(
      pickedCount(starterPack('evening'), defaultChoices(starterPack('evening'), existing)),
    ).toBe(4);
    const rooms = defaultChoices(starterPack('rooms'), existing);
    expect([...rooms.picked].some((k) => k.startsWith('kitchen.'))).toBe(false);
    expect(rooms.picked.has(zoneTaskKey('bathroom', 'sink'))).toBe(true);
  });
});

describe('buildPack', () => {
  it('a routine pack: daily cards in a routine, in the pack’s area, only those picked', () => {
    const pack = starterPack('morning');
    const choices = { ...defaultChoices(pack, NONE), picked: new Set(['up', 'bed', 'look']) };
    const { cards, routines, zones } = buildPack(pack, choices, TODAY, SETTINGS, ctx());
    expect(zones).toEqual([]);
    expect(cards.map((c) => c.title)).toEqual([
      'Get up before everyone else',
      'Make the bed',
      'Look over today’s cards',
    ]);
    const [routine] = routines;
    expect(routine).toMatchObject({ name: 'Up and dressed', dayPart: 'morning', dayPlace: null });
    expect(routine?.cardIds).toEqual(cards.map((c) => c.id));
    for (const card of cards) {
      expect(card).toMatchObject({ categoryId: 'daily', status: 'active', routineId: routine?.id });
      expect(cardProblems(card)).toEqual([]);
    }
    expect(routine && routineProblems(routine)).toEqual([]);
  });

  it('a routine pack with nothing picked adds nothing', () => {
    const pack = starterPack('evening');
    const result = buildPack(
      pack,
      { ...defaultChoices(pack, NONE), picked: new Set() },
      TODAY,
      SETTINGS,
      ctx(),
    );
    expect(result).toEqual({ cards: [], routines: [], zones: [] });
  });

  it('room lists: zones with the picked tasks only, and no cards; an empty zone is left out', () => {
    const pack = starterPack('rooms');
    const picked = new Set([
      zoneTaskKey('kitchen', 'dishes'),
      zoneTaskKey('kitchen', 'oven'),
      zoneTaskKey('bedroom', 'sheets'),
    ]);
    const { cards, zones } = buildPack(
      pack,
      { ...defaultChoices(pack, NONE), picked },
      TODAY,
      SETTINGS,
      ctx(),
    );
    expect(cards).toEqual([]);
    expect(
      zones.map((z) => [z.name, z.tasks.map((t) => [t.title, t.frequency, t.cardId])]),
    ).toEqual([
      [
        'Kitchen',
        [
          ['Wash the dishes', 'daily', null],
          ['Clean the oven', 'monthly', null],
        ],
      ],
      ['Bedroom', [['Change the sheets', 'weekly', null]]],
    ]);
    for (const zone of zones) expect(zoneProblems(zone)).toEqual([]);
  });

  it('the week plan: weekly cards on the days chosen, the meal plan on Plan meals', () => {
    const pack = starterPack('week') as WeekPack;
    const choices = {
      ...defaultChoices(pack, NONE),
      days: { ...defaultChoices(pack, NONE).days, laundry: 3 as const },
    };
    const { cards } = buildPack(pack, choices, TODAY, SETTINGS, ctx());
    expect(cards.map((c) => c.title)).toEqual([
      'Laundry',
      'Clean the house',
      'Plan meals',
      'Grocery shopping',
      'Free day',
    ]);
    const byTitle = new Map(cards.map((c) => [c.title, c]));
    // Laundry moved to Wednesday: next Wednesday, Dec 9. Clean the house is today, Thursday.
    expect(byTitle.get('Laundry')).toMatchObject({
      categoryId: 'recurring',
      dueDate: '2026-12-09',
    });
    expect(byTitle.get('Laundry')?.recurrence).toMatchObject({
      freq: 'weekly',
      byWeekday: [3],
      interval: 1,
    });
    expect(byTitle.get('Clean the house')?.dueDate).toBe('2026-12-03');
    expect(byTitle.get('Free day')?.dueDate).toBe('2026-12-06');
    const notes = byTitle.get('Plan meals')?.details.map((b) => (b.type === 'text' ? b.text : ''));
    expect(notes).toEqual([
      'Sunday: Crockpot',
      'Monday: Simple',
      'Tuesday: Crockpot',
      'Wednesday: Simple',
      'Thursday: Leftovers',
      'Friday: Eat out',
      'Saturday: Elaborate',
    ]);
    expect(byTitle.get('Laundry')?.details).toEqual([]);
    for (const card of cards) {
      expect(cardProblems(card)).toEqual([]);
      expect(placeCard(card, 'recurring', TODAY, tabLayout(TODAY, SETTINGS))).not.toBeNull();
    }
  });

  it('the week plan without its meal plan, or without Plan meals, has no meal notes', () => {
    const pack = starterPack('week') as WeekPack;
    const skip = { ...defaultChoices(pack, NONE), meals: null };
    expect(addsMealPlan(pack, skip)).toBe(false);
    const plan = buildPack(pack, skip, TODAY, SETTINGS, ctx()).cards.find(
      (c) => c.title === 'Plan meals',
    );
    expect(plan?.details).toEqual([]);
    const noPlan = { ...defaultChoices(pack, NONE), picked: new Set(['laundry']) };
    expect(addsMealPlan(pack, noPlan)).toBe(false);
    expect(buildPack(pack, noPlan, TODAY, SETTINGS, ctx()).cards.map((c) => c.title)).toEqual([
      'Laundry',
    ]);
  });

  it('in Daily / Weekly / Monthly, the week plan’s cards live behind Weekly', () => {
    const broad: TabSettings = { ...SETTINGS, mode: 'broad' };
    const pack = starterPack('week');
    const { cards } = buildPack(pack, defaultChoices(pack, NONE), TODAY, broad, ctx());
    expect(cards.every((c) => c.tabId === 'weekly' && c.dueDate !== null)).toBe(true);
  });
});

describe('mealPlanLines', () => {
  it('lists the week from the user’s first day', () => {
    const meals = [
      'simple',
      'elaborate',
      'crockpot',
      'leftovers',
      'eatOut',
      'simple',
      'simple',
    ] as const;
    expect(mealPlanLines(meals, 1)[0]).toBe('Monday: Elaborate');
    expect(mealPlanLines(meals, 1)[6]).toBe('Sunday: Simple');
  });
});
