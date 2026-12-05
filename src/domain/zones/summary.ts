/** How far along each zone is, for the Zones list (part 8.1). */
import type { Zone } from '../model/zone';

export interface ZoneSummary {
  tasks: number;
  /** Tasks whose card still exists (WL 7.11.4.3). */
  withCards: number;
}

export function zoneSummary(zone: Zone, cardIds: ReadonlySet<string>): ZoneSummary {
  return {
    tasks: zone.tasks.length,
    withCards: zone.tasks.filter((t) => t.cardId !== null && cardIds.has(t.cardId)).length,
  };
}

/** "6 tasks, 4 with cards", "3 tasks, all with cards", "No tasks yet". */
export function zoneSummaryText({ tasks, withCards }: ZoneSummary): string {
  if (tasks === 0) return 'No tasks yet';
  const count = `${String(tasks)} task${tasks === 1 ? '' : 's'}`;
  if (withCards === 0) return `${count}, no cards yet`;
  if (withCards === tasks)
    return tasks === 1 ? `${count}, with its card` : `${count}, all with cards`;
  return `${count}, ${String(withCards)} with ${withCards === 1 ? 'a card' : 'cards'}`;
}

/** Zones in name order (case and accents ignored). */
export function sortZones(zones: readonly Zone[]): Zone[] {
  return [...zones].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );
}
