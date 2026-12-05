import type { SubtaskTarget } from '@domain/advance';
import type { LocalDate } from '@domain/model';
import { findTab, tabLayout, type TabSettings } from '@domain/tabs';
import { formatShortDate } from '@features/cardEditor/formatShortDate';

/**
 * The toast after scheduling a project's subtask (6.3a–b, D-122): "Scheduled “Call plumber”
 * → Saturday" ("→ Today" for today's tab or date), or "“Call plumber” is back with the
 * project".
 */
export function subtaskScheduledMessage(
  name: string,
  target: SubtaskTarget,
  today: LocalDate,
  settings: TabSettings,
): string {
  if (target === 'project') return `“${name}” is back with the project`;
  return `Scheduled “${name}” → ${placeName(target, today, settings)}`;
}

function placeName(
  target: Exclude<SubtaskTarget, 'project'>,
  today: LocalDate,
  settings: TabSettings,
): string {
  if ('date' in target) return target.date === today ? 'Today' : formatShortDate(target.date);
  if (target.tabId === tabLayout(today, settings).tabFor(today)) return 'Today';
  return findTab(target.tabId, settings)?.label ?? target.tabId;
}
