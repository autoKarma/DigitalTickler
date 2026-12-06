/** Words on the zone review screen (part 8.3, D-164). */
import type { FileTarget } from '@domain/advance';
import type { ReviewSectionId } from '@domain/zones';
import type { LocalDate, Tab } from '@domain/model';
import { formatShortDate } from '@features/cardEditor/formatShortDate';

export const SECTION_LABELS: Record<ReviewSectionId, { now: string; later: string }> = {
  today: { now: 'Today', later: 'Tomorrow' },
  week: { now: 'This week', later: 'Next week' },
  month: { now: 'This month', later: 'Next month' },
};

/** "Saturday", in the user's language. */
function weekdayName(date: LocalDate, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

const SUFFIXES: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'st', two: 'nd', few: 'rd' };

function ordinal(day: number): string {
  const rule = new Intl.PluralRules('en', { type: 'ordinal' }).select(day);
  return `${String(day)}${SUFFIXES[rule] ?? 'th'}`;
}

/**
 * What a section's cards will do, e.g. "Every day, starting today.", "Every Saturday,
 * starting Sat, Dec 12." or "On the last day of each month, starting Thu, Dec 31."
 */
export function sectionHint(
  section: ReviewSectionId,
  start: LocalDate,
  today: LocalDate,
  lastOfMonth: boolean,
): string {
  const from = start === today ? 'today' : formatShortDate(start);
  if (section === 'today') return `Every day, starting ${from}.`;
  if (section === 'week') return `Every ${weekdayName(start)}, starting ${from}.`;
  const day = Number(start.slice(8, 10));
  const when = lastOfMonth
    ? 'On the last day of each month'
    : `On the ${ordinal(day)} of each month`;
  return `${when}, starting ${from}.`;
}

/** Where a card was put: a folder's name, or a date. */
export function targetLabel(target: FileTarget, tabs: readonly Tab[]): string {
  if ('date' in target) return formatShortDate(target.date);
  return tabs.find((t) => t.id === target.tabId)?.label ?? target.tabId;
}

export function fileButtonLabel(count: number): string {
  return count === 1 ? 'File 1 card' : `File ${String(count)} cards`;
}

export function filedMessage(count: number, zoneName: string): string {
  return `Filed ${count === 1 ? '1 card' : `${String(count)} cards`} for “${zoneName}”`;
}
