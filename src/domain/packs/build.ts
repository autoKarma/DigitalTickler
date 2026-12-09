/**
 * Adding a starter pack (part 11.5, D-187): what the preview starts with, and the cards,
 * routines and zones the picks become. Pure: nothing is saved here.
 */
import { createCard, textBlock, type Card } from '../model/card';
import type { ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { RecurrenceRule, Weekday } from '../model/recurrence';
import { createRoutine, type Routine } from '../model/routine';
import { createZone, zoneTask, type Zone } from '../model/zone';
import { fileNewCard } from '../advance/fileNew';
import type { TabSettings } from '../tabs/engine';
import {
  DAY_NAMES,
  MEAL_NAMES,
  type MealKind,
  type RoutinePack,
  type StarterPack,
  type WeekPack,
  type ZonesPack,
} from './content';

/** What the user picked in a pack's preview. */
export interface PackChoices {
  /**
   * The items to add, by key: a routine's items and the week plan's jobs by their own key,
   * a zone's tasks as `zone.task` (e.g. `kitchen.dishes`).
   */
  picked: ReadonlySet<string>;
  /** The week plan: each job's day, by key. */
  days: Readonly<Record<string, Weekday>>;
  /** The week plan: a meal for each day, Sunday first; null skips the meal plan. */
  meals: readonly MealKind[] | null;
}

/** What the user has already, so a pack doesn't add a second one by default. */
export interface Existing {
  routineNames: readonly string[];
  zoneNames: readonly string[];
}

export interface PackResult {
  cards: Card[];
  routines: Routine[];
  zones: Zone[];
}

const sameName = (names: readonly string[], name: string) =>
  names.some((n) => n.trim().toLowerCase() === name.toLowerCase());

export const zoneTaskKey = (zone: string, task: string): string => `${zone}.${task}`;

/**
 * The preview's first picks: everything, except a routine or zone the user already has one
 * of by that name (it starts unticked). The week plan's days and meals are the suggested.
 */
export function defaultChoices(pack: StarterPack, existing: Existing): PackChoices {
  const keys = ((): string[] => {
    switch (pack.kind) {
      case 'routine':
        return sameName(existing.routineNames, pack.routineName)
          ? []
          : pack.items.map((i) => i.key);
      case 'zones':
        return pack.zones.flatMap((z) =>
          sameName(existing.zoneNames, z.name) ? [] : z.tasks.map((t) => zoneTaskKey(z.key, t.key)),
        );
      case 'week':
        return pack.jobs.map((j) => j.key);
    }
  })();
  return {
    picked: new Set(keys),
    days: pack.kind === 'week' ? Object.fromEntries(pack.jobs.map((j) => [j.key, j.day])) : {},
    meals: pack.kind === 'week' ? [...pack.meals] : null,
  };
}

/** How many things Add will make (cards, or zone tasks): for "Add N". */
export function pickedCount(pack: StarterPack, choices: PackChoices): number {
  switch (pack.kind) {
    case 'routine':
      return pack.items.filter((i) => choices.picked.has(i.key)).length;
    case 'zones':
      return pack.zones.reduce(
        (n, z) => n + z.tasks.filter((t) => choices.picked.has(zoneTaskKey(z.key, t.key))).length,
        0,
      );
    case 'week':
      return pack.jobs.filter((j) => choices.picked.has(j.key)).length;
  }
}

/** Whether the meal plan will be added: it goes on the meal planning job's card. */
export function addsMealPlan(pack: WeekPack, choices: PackChoices): boolean {
  return choices.meals !== null && choices.picked.has(pack.mealsOn);
}

/** The meal plan's lines, in the order of the user's week, e.g. "Monday: Simple". */
export function mealPlanLines(meals: readonly MealKind[], weekStartsOn: Weekday): string[] {
  return DAY_NAMES.map((_, i) => (weekStartsOn + i) % 7).map(
    (day) => `${DAY_NAMES[day] ?? ''}: ${MEAL_NAMES[meals[day] ?? 'simple']}`,
  );
}

/** The cards, routines and zones the picks become, filed as if made one at a time. */
export function buildPack(
  pack: StarterPack,
  choices: PackChoices,
  today: LocalDate,
  settings: TabSettings,
  ctx: ModelContext,
): PackResult {
  switch (pack.kind) {
    case 'routine':
      return buildRoutine(pack, choices, today, settings, ctx);
    case 'zones':
      return buildZones(pack, choices, ctx);
    case 'week':
      return buildWeek(pack, choices, today, settings, ctx);
  }
}

function filed(card: Card, today: LocalDate, settings: TabSettings, ctx: ModelContext): Card {
  const kind = card.categoryId === 'daily' ? 'daily' : 'recurring';
  const result = fileNewCard(card, kind, today, settings, ctx);
  // A pack's card always has a title and, if repeating, a valid rule from today on.
  if (!result.ok) throw new Error(`Can't file the pack card “${card.title}”`);
  return result.card;
}

function buildRoutine(
  pack: RoutinePack,
  choices: PackChoices,
  today: LocalDate,
  settings: TabSettings,
  ctx: ModelContext,
): PackResult {
  const items = pack.items.filter((i) => choices.picked.has(i.key));
  if (items.length === 0) return { cards: [], routines: [], zones: [] };
  const routineId = ctx.newId();
  const cards = items.map((item) => ({
    ...filed(createCard({ title: item.title, categoryId: 'daily' }, ctx), today, settings, ctx),
    routineId,
  }));
  const routine: Routine = {
    ...createRoutine({ name: pack.routineName, cardIds: cards.map((c) => c.id) }, ctx),
    id: routineId,
    dayPart: pack.dayPart,
  };
  return { cards, routines: [routine], zones: [] };
}

function buildZones(pack: ZonesPack, choices: PackChoices, ctx: ModelContext): PackResult {
  const zones = pack.zones.flatMap((z) => {
    const tasks = z.tasks.filter((t) => choices.picked.has(zoneTaskKey(z.key, t.key)));
    if (tasks.length === 0) return [];
    return [
      {
        ...createZone({ name: z.name }, ctx),
        tasks: tasks.map((t) => zoneTask(t.title, t.frequency, ctx)),
      },
    ];
  });
  return { cards: [], routines: [], zones };
}

function weeklyOn(day: Weekday, today: LocalDate, settings: TabSettings): RecurrenceRule {
  return {
    freq: 'weekly',
    interval: 1,
    byWeekday: [day],
    weekStart: settings.weekStartsOn,
    start: today,
    end: { type: 'never' },
  };
}

function buildWeek(
  pack: WeekPack,
  choices: PackChoices,
  today: LocalDate,
  settings: TabSettings,
  ctx: ModelContext,
): PackResult {
  const cards = pack.jobs
    .filter((j) => choices.picked.has(j.key))
    .map((job) => {
      const meals = job.key === pack.mealsOn && addsMealPlan(pack, choices) ? choices.meals : null;
      const card = createCard(
        {
          title: job.title,
          categoryId: 'recurring',
          recurrence: weeklyOn(choices.days[job.key] ?? job.day, today, settings),
          // In Daily / Weekly / Monthly, a weekly card lives behind Weekly (D-173).
          tabId: settings.mode === 'broad' ? 'weekly' : null,
          details: meals
            ? mealPlanLines(meals, settings.weekStartsOn).map((line) => textBlock(line, ctx))
            : [],
        },
        ctx,
      );
      return filed(card, today, settings, ctx);
    });
  return { cards, routines: [], zones: [] };
}
