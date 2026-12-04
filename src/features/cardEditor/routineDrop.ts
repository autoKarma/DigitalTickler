/** Drop targets of the routines rail (part 5.1). */

/** Drop ids of the routines rail start with this (tab ids never do). */
export const ROUTINE_DROP_PREFIX = 'routine:';
export const NEW_ROUTINE_DROP_ID = `${ROUTINE_DROP_PREFIX}new`;

/** The routine a drop id names: its id, 'new', or null for any other drop target. */
export function routineDropTarget(id: string): string | null {
  return id.startsWith(ROUTINE_DROP_PREFIX) ? id.slice(ROUTINE_DROP_PREFIX.length) : null;
}
