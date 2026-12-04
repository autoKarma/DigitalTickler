/**
 * A list of cards (or things carrying a card, like catch-up items) with each routine's
 * members gathered into one routine entry (part 5.4, D-111). Unlike the Today table, the
 * list keeps the order it was given: a routine sits where its first member was.
 */
import type { Card } from '../model/card';
import type { Routine } from '../model/routine';

export type RoutineGroup<T> =
  | { kind: 'card'; value: T }
  /** The routine's members, in the routine's order. */
  | { kind: 'routine'; routine: Routine; items: T[] };

export function groupByRoutine<T>(
  list: readonly T[],
  cardOf: (value: T) => Card,
  routines: readonly Routine[],
): RoutineGroup<T>[] {
  const byId = new Map(routines.map((r) => [r.id, r]));
  const groups = new Map<string, Extract<RoutineGroup<T>, { kind: 'routine' }>>();
  const entries: RoutineGroup<T>[] = [];
  for (const value of list) {
    const { routineId } = cardOf(value);
    const routine = routineId === null ? undefined : byId.get(routineId);
    if (!routine) {
      entries.push({ kind: 'card', value });
      continue;
    }
    const group = groups.get(routine.id);
    if (group) {
      group.items.push(value);
    } else {
      const created = { kind: 'routine' as const, routine, items: [value] };
      groups.set(routine.id, created);
      entries.push(created);
    }
  }
  for (const group of groups.values()) {
    const place = (value: T) => {
      const i = group.routine.cardIds.indexOf(cardOf(value).id);
      return i < 0 ? Number.MAX_SAFE_INTEGER : i;
    };
    group.items.sort((a, b) => place(a) - place(b));
  }
  return entries;
}
