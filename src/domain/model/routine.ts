/** Routines: daily cards grouped onto one routine card (WL 7.7.1.4–7). */
import { tablePlaceValid, type DayPart } from './dayPart';
import { timestamp, type ModelContext, type Timestamp } from './ids';
import { hasDuplicates, isFilled, problem, type Problem } from './problem';

export interface Routine {
  id: string;
  name: string;
  /**
   * The daily cards in this routine, in display order. Each of those cards also has
   * `routineId` set to this routine; the data layer keeps the two in step.
   */
  cardIds: string[];
  /**
   * Its area on the Today table and its place inside it, remembered like a daily card's
   * (part 11.4, D-182). Null: the middle area, at the end of it.
   */
  dayPart: DayPart | null;
  dayPlace: number | null;
  ownerId: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export function createRoutine(
  input: { name: string; cardIds?: string[] },
  ctx: ModelContext,
): Routine {
  const now = timestamp(ctx.clock);
  return {
    id: ctx.newId(),
    name: input.name.trim(),
    cardIds: [...(input.cardIds ?? [])],
    dayPart: null,
    dayPlace: null,
    ownerId: null,
    createdAt: now,
    updatedAt: now,
  };
}

export type RoutineProblemCode = 'nameRequired' | 'duplicateCard' | 'invalidDayPart';

export function routineProblems(routine: Routine): Problem<RoutineProblemCode>[] {
  const problems: Problem<RoutineProblemCode>[] = [];
  if (!isFilled(routine.name)) problems.push(problem('nameRequired', 'name'));
  if (hasDuplicates(routine.cardIds)) problems.push(problem('duplicateCard', 'cardIds'));
  if (!tablePlaceValid(routine.dayPart, routine.dayPlace)) {
    problems.push(problem('invalidDayPart', 'dayPart'));
  }
  return problems;
}
