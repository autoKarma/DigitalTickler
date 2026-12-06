/**
 * Editing a zone on its page (part 8.2, D-163): every change is saved as it is made, so
 * these are small pure steps, each stamping `updatedAt`.
 */
import type { Card } from '../model/card';
import { timestamp, type ModelContext } from '../model/ids';
import { isFilled } from '../model/problem';
import { zoneTask, type Zone, type ZoneFrequency, type ZoneTask } from '../model/zone';

type Ctx = Pick<ModelContext, 'clock'>;

const touch = (zone: Zone, ctx: Ctx, changes: Partial<Zone>): Zone => ({
  ...zone,
  ...changes,
  updatedAt: timestamp(ctx.clock),
});

/** The name as typed: it is checked (`nameRequired`) when saved, not trimmed mid-typing. */
export function renameZone(zone: Zone, name: string, ctx: Ctx): Zone {
  return touch(zone, ctx, { name });
}

export function setZoneColor(zone: Zone, color: string | null, ctx: Ctx): Zone {
  return touch(zone, ctx, { color: color === null ? null : color.toLowerCase() });
}

/** A new task at the end of the list: weekly unless told otherwise, with no card yet. */
export function addZoneTask(
  zone: Zone,
  title: string,
  ctx: Pick<ModelContext, 'clock' | 'newId'>,
  frequency: ZoneFrequency = 'weekly',
): { zone: Zone; task: ZoneTask } {
  const task = zoneTask(title, frequency, ctx);
  return { zone: touch(zone, ctx, { tasks: [...zone.tasks, task] }), task };
}

export function editZoneTask(
  zone: Zone,
  taskId: string,
  changes: Partial<Pick<ZoneTask, 'title' | 'frequency'>>,
  ctx: Ctx,
): Zone {
  if (!zone.tasks.some((t) => t.id === taskId)) return zone;
  return touch(zone, ctx, {
    tasks: zone.tasks.map((t) => (t.id === taskId ? { ...t, ...changes } : t)),
  });
}

/** A removed task and where it was, to put it back (Undo). */
export interface RemovedTask {
  task: ZoneTask;
  index: number;
}

export function removeZoneTask(
  zone: Zone,
  taskId: string,
  ctx: Ctx,
): { zone: Zone; removed: RemovedTask | null } {
  const index = zone.tasks.findIndex((t) => t.id === taskId);
  const task = zone.tasks[index];
  if (!task) return { zone, removed: null };
  return {
    zone: touch(zone, ctx, { tasks: zone.tasks.filter((t) => t.id !== taskId) }),
    removed: { task, index },
  };
}

/** Puts a removed task back in its old place (or at the end), unless it is already there. */
export function restoreZoneTask(zone: Zone, { task, index }: RemovedTask, ctx: Ctx): Zone {
  if (zone.tasks.some((t) => t.id === task.id)) return zone;
  const tasks = [...zone.tasks];
  tasks.splice(Math.min(index, tasks.length), 0, task);
  return touch(zone, ctx, { tasks });
}

/**
 * Renaming a task renames its card too (D-163), once the new title has text; null when the
 * card already has that title.
 */
export function followTaskTitle(card: Card, title: string, ctx: Ctx): Card | null {
  const next = title.trim();
  if (!isFilled(next) || next === card.title) return null;
  return { ...card, title: next, updatedAt: timestamp(ctx.clock) };
}

/** The card of a task that was removed, or of a deleted zone: it stays, outside the zone. */
export function unlinkFromZone(card: Card, ctx: Ctx): Card {
  return card.zoneId === null ? card : { ...card, zoneId: null, updatedAt: timestamp(ctx.clock) };
}
