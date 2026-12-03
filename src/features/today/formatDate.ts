import type { LocalDate } from '@domain/model';

/** "Thursday, December 3" in the user's language. LocalDate has no time zone, so read it as UTC. */
export function formatLongDate(date: LocalDate, locale?: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${date}T12:00:00Z`));
}
