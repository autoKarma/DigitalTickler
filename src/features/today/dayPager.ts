/**
 * The day Today shows (part 13.5, D-198, D-200): today, or up to a week before or after it.
 * Kept outside the screen, so opening a card from another day and coming back returns to
 * that day; a reload starts on today.
 */
import { useSyncExternalStore } from 'react';
import { pagerOffset } from '@domain/advance';
import type { LocalDate } from '@domain/model';

let offset = 0;
const listeners = new Set<() => void>();

export function setDayOffset(next: number): void {
  const kept = pagerOffset(next);
  if (kept === offset) return;
  offset = kept;
  for (const listener of listeners) listener();
}

/** The day shown, as days from today (negative: before). */
export function useDayOffset(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => offset,
  );
}

/** The day's name above its date: Today, Yesterday, Tomorrow, else the weekday. */
export function dayTitle(dayOffset: number, date: LocalDate, locale?: string): string {
  if (dayOffset === 0) return 'Today';
  if (dayOffset === -1) return 'Yesterday';
  if (dayOffset === 1) return 'Tomorrow';
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );
  // A week away is the same weekday as today.
  if (dayOffset === -7) return `Last ${weekday}`;
  if (dayOffset === 7) return `Next ${weekday}`;
  return weekday;
}
