/**
 * The starter packs (part 11.5, D-187), from the Sidetracked Home Executive notes (WL "Notes
 * from the Sidetracked Home Executive"). Each item has a stable key, so the picks in a
 * preview survive a re-render and tests can name them.
 */
import type { DayPart } from '../model/dayPart';
import type { Weekday } from '../model/recurrence';
import type { ZoneFrequency } from '../model/zone';

export interface PackItem {
  key: string;
  title: string;
}

/** A routine of daily cards in one area of Today. */
export interface RoutinePack {
  id: 'morning' | 'evening';
  kind: 'routine';
  name: string;
  description: string;
  /** The routine's name. */
  routineName: string;
  dayPart: DayPart;
  items: readonly PackItem[];
}

export interface ZoneTaskItem extends PackItem {
  frequency: ZoneFrequency;
}

/** Zones (rooms) with their task lists; cards are made from them on each zone's page. */
export interface ZonesPack {
  id: 'rooms';
  kind: 'zones';
  name: string;
  description: string;
  zones: readonly { key: string; name: string; tasks: readonly ZoneTaskItem[] }[];
}

export interface WeekJob extends PackItem {
  day: Weekday;
}

export const MEAL_KINDS = ['simple', 'elaborate', 'crockpot', 'leftovers', 'eatOut'] as const;
export type MealKind = (typeof MEAL_KINDS)[number];

/** Weekly recurring cards for the big jobs, each on a day, with an optional meal plan. */
export interface WeekPack {
  id: 'week';
  kind: 'week';
  name: string;
  description: string;
  jobs: readonly WeekJob[];
  /** The job whose card carries the meal plan (D-187). */
  mealsOn: string;
  /** The suggested meal for each day, Sunday first. */
  meals: readonly MealKind[];
}

export type StarterPack = RoutinePack | ZonesPack | WeekPack;
export type PackId = StarterPack['id'];

export const MEAL_NAMES: Record<MealKind, string> = {
  simple: 'Simple',
  elaborate: 'Elaborate',
  crockpot: 'Crockpot',
  leftovers: 'Leftovers',
  eatOut: 'Eat out',
};

export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const daily = (key: string, title: string): ZoneTaskItem => ({ key, title, frequency: 'daily' });
const weekly = (key: string, title: string): ZoneTaskItem => ({ key, title, frequency: 'weekly' });
const monthly = (key: string, title: string): ZoneTaskItem => ({
  key,
  title,
  frequency: 'monthly',
});

/** The packs, in the order they are offered. */
export const STARTER_PACKS: readonly StarterPack[] = [
  {
    id: 'morning',
    kind: 'routine',
    name: 'Up and dressed',
    description: 'A morning routine, to beat the “I have all day” feeling.',
    routineName: 'Up and dressed',
    dayPart: 'morning',
    items: [
      { key: 'up', title: 'Get up before everyone else' },
      { key: 'dressed', title: 'Get dressed, down to your shoes' },
      { key: 'bed', title: 'Make the bed' },
      { key: 'breakfast', title: 'Eat breakfast' },
      { key: 'look', title: 'Look over today’s cards' },
    ],
  },
  {
    id: 'evening',
    kind: 'routine',
    name: 'Evening wind-down',
    description: 'An evening routine, to get tomorrow off to a good start.',
    routineName: 'Evening wind-down',
    dayPart: 'evening',
    items: [
      { key: 'tidy', title: 'Tidy up for 15 minutes' },
      { key: 'clothes', title: 'Set out tomorrow’s clothes' },
      { key: 'look', title: 'Look over tomorrow’s cards' },
      { key: 'lights', title: 'Lights out on time' },
    ],
  },
  {
    id: 'rooms',
    kind: 'zones',
    name: 'Room lists',
    description:
      'A zone for each room, with what it needs daily, weekly and monthly. Make the cards on each zone’s page.',
    zones: [
      {
        key: 'kitchen',
        name: 'Kitchen',
        tasks: [
          daily('dishes', 'Wash the dishes'),
          daily('counters', 'Wipe the counters'),
          weekly('floor', 'Mop the floor'),
          weekly('fridge', 'Clear out the fridge'),
          monthly('oven', 'Clean the oven'),
        ],
      },
      {
        key: 'bathroom',
        name: 'Bathroom',
        tasks: [
          daily('sink', 'Wipe the sink'),
          weekly('toilet', 'Clean the toilet'),
          weekly('towels', 'Change the towels'),
          monthly('grout', 'Scrub the grout'),
        ],
      },
      {
        key: 'bedroom',
        name: 'Bedroom',
        tasks: [
          daily('clothes', 'Put clothes away'),
          weekly('sheets', 'Change the sheets'),
          weekly('dust', 'Dust'),
          monthly('mattress', 'Turn the mattress'),
        ],
      },
      {
        key: 'living',
        name: 'Living room',
        tasks: [
          daily('pickup', 'Pick up clutter'),
          weekly('vacuum', 'Vacuum'),
          weekly('dust', 'Dust'),
          monthly('windows', 'Wash the windows'),
        ],
      },
    ],
  },
  {
    id: 'week',
    kind: 'week',
    name: 'Basic week plan',
    description: 'A day for each big job, and what kind of meals to cook.',
    jobs: [
      { key: 'laundry', title: 'Laundry', day: 1 },
      { key: 'clean', title: 'Clean the house', day: 4 },
      { key: 'meals', title: 'Plan meals', day: 5 },
      { key: 'groceries', title: 'Grocery shopping', day: 6 },
      { key: 'free', title: 'Free day', day: 0 },
    ],
    mealsOn: 'meals',
    meals: ['crockpot', 'simple', 'crockpot', 'simple', 'leftovers', 'eatOut', 'elaborate'],
  },
];

export function starterPack(id: PackId): StarterPack {
  const pack = STARTER_PACKS.find((p) => p.id === id);
  if (!pack) throw new RangeError(`No starter pack ${id}`);
  return pack;
}
