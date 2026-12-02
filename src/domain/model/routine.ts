/** Routines: daily cards grouped onto one routine card (WL 7.7.1.4–7). */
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
    ownerId: null,
    createdAt: now,
    updatedAt: now,
  };
}

export type RoutineProblemCode = 'nameRequired' | 'duplicateCard';

export function routineProblems(routine: Routine): Problem<RoutineProblemCode>[] {
  const problems: Problem<RoutineProblemCode>[] = [];
  if (!isFilled(routine.name)) problems.push(problem('nameRequired', 'name'));
  if (hasDuplicates(routine.cardIds)) problems.push(problem('duplicateCard', 'cardIds'));
  return problems;
}
