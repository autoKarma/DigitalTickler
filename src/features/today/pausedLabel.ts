import { activePause } from '@domain/advance';
import type { Card, LocalDate } from '@domain/model';
import { daysBetween } from '@domain/tabs';

/** The tag on a paused daily or recurring card (D-139), shown after a pause icon. */
export interface PausedLabel {
  /** Shown after the icon: "till Sat", "till Dec 19", or nothing (paused in Someday). */
  short: string;
  /** Read out: "Paused until Saturday", "Paused until December 19", or "Paused". */
  full: string;
}

const format = (date: LocalDate, options: Intl.DateTimeFormatOptions, locale?: string) =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );

/** The tag for `card` on `today`, or undefined when it isn't paused. */
export function pausedLabel(
  card: Pick<Card, 'pauses'>,
  today: LocalDate,
  locale?: string,
): PausedLabel | undefined {
  const pause = activePause(card, today);
  if (!pause) return undefined;
  const until = pause.until;
  if (until === null) return { short: '', full: 'Paused' };
  const soon = daysBetween(today, until) < 7;
  const short = soon
    ? format(until, { weekday: 'short' }, locale)
    : format(until, { month: 'short', day: 'numeric' }, locale);
  const full = soon
    ? format(until, { weekday: 'long' }, locale)
    : format(until, { month: 'long', day: 'numeric' }, locale);
  return { short: `till ${short}`, full: `Paused until ${full}` };
}

/**
 * The toast after a paused card is moved (D-139): "Paused “Stretch” till Sat", "Paused
 * “Stretch” in Someday", or, moved to today, "“Stretch” is back on its schedule".
 */
export function pausedMoveMessage(
  title: string,
  after: Pick<Card, 'pauses'>,
  today: LocalDate,
  where: string,
  locale?: string,
): string {
  const label = pausedLabel(after, today, locale);
  if (!label) return `“${title}” is back on its schedule`;
  return label.short === '' ? `Paused “${title}” in ${where}` : `Paused “${title}” ${label.short}`;
}
