/** Zones or groups: a room or area with its list of tasks (WL 7.11). */
import { timestamp, type ModelContext, type Timestamp } from './ids';
import { hasDuplicates, isFilled, isHexColor, problem, type Problem } from './problem';

export const ZONE_FREQUENCIES = ['daily', 'weekly', 'monthly'] as const;
export type ZoneFrequency = (typeof ZONE_FREQUENCIES)[number];

/** One row on the zone page. */
export interface ZoneTask {
  id: string;
  title: string;
  frequency: ZoneFrequency;
  /** The card created for this task, once there is one (WL 7.11.4.3). */
  cardId: string | null;
}

export interface Zone {
  id: string;
  name: string;
  /** The zone's own color, if the user chose one (WL 7.11.3). */
  color: string | null;
  tasks: ZoneTask[];
  ownerId: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export function createZone(
  input: { name: string; color?: string | null },
  ctx: ModelContext,
): Zone {
  const now = timestamp(ctx.clock);
  return {
    id: ctx.newId(),
    name: input.name.trim(),
    color: input.color ? input.color.toLowerCase() : null,
    tasks: [],
    ownerId: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function zoneTask(
  title: string,
  frequency: ZoneFrequency,
  ctx: Pick<ModelContext, 'newId'>,
): ZoneTask {
  return { id: ctx.newId(), title, frequency, cardId: null };
}

/** Tasks with a title and no card yet: what "Create cards" will turn into cards. */
export function tasksNeedingCards(zone: Zone): ZoneTask[] {
  return zone.tasks.filter((t) => t.cardId === null && isFilled(t.title));
}

export type ZoneProblemCode =
  'nameRequired' | 'invalidColor' | 'invalidFrequency' | 'duplicateTaskId';

export function zoneProblems(zone: Zone): Problem<ZoneProblemCode>[] {
  const problems: Problem<ZoneProblemCode>[] = [];
  if (!isFilled(zone.name)) problems.push(problem('nameRequired', 'name'));
  if (zone.color !== null && !isHexColor(zone.color))
    problems.push(problem('invalidColor', 'color'));
  if (zone.tasks.some((t) => !(ZONE_FREQUENCIES as readonly string[]).includes(t.frequency))) {
    problems.push(problem('invalidFrequency', 'tasks'));
  }
  if (hasDuplicates(zone.tasks.map((t) => t.id)))
    problems.push(problem('duplicateTaskId', 'tasks'));
  return problems;
}
