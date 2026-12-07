/** When a card's metrics start over (WL 7.5; D-089). */
import type { CardKind } from '../model/category';
import type { LocalDate } from '../model/localDate';
import type { ResetInterval } from '../model/metrics';
import type { RecurrenceRule } from '../model/recurrence';
import { endOfMonth, fromParts, maxDate, parts, startOfMonth } from '../tabs/dates';

export type ResolvedResetInterval = Exclude<ResetInterval, 'auto'>;

/** Longest gap (in days or weeks) that still counts as "at least once a month". */
const MAX_MONTHLY_DAYS = 31;
const MAX_MONTHLY_WEEKS = 4;

/**
 * The `auto` interval, by how often the card is due (D-089):
 * - more than once a week → monthly (daily cards, every 2–6 days, Mon/Wed/Fri);
 * - once a week up to once a month → yearly (weekly, every 2–4 weeks, monthly);
 * - rarer → manual (every 2+ months, yearly).
 * - A Weekly or Monthly card with no set day (`home`, Daily / Weekly / Monthly) → yearly.
 */
export function autoResetInterval(
  kind: CardKind | undefined,
  rule: RecurrenceRule | null,
  home: 'weekly' | 'monthly' | null = null,
): ResolvedResetInterval {
  if (kind === 'daily') return 'month';
  // A Weekly or Monthly card with no set day counts weeks or months (D-175): yearly.
  if (kind === 'recurring' && !rule && home !== null) return 'year';
  if (kind !== 'recurring' || !rule) return 'manual';
  switch (rule.freq) {
    case 'daily':
      if (rule.interval < 7) return 'month';
      return rule.interval <= MAX_MONTHLY_DAYS ? 'year' : 'manual';
    case 'weekly': {
      const perWeek = (rule.byWeekday?.length ?? 1) / rule.interval;
      if (perWeek > 1) return 'month';
      return rule.interval <= MAX_MONTHLY_WEEKS ? 'year' : 'manual';
    }
    case 'monthly':
      return rule.interval === 1 ? 'year' : 'manual';
    case 'yearly':
      return 'manual';
  }
}

export function resolveResetInterval(
  setting: ResetInterval,
  kind: CardKind | undefined,
  rule: RecurrenceRule | null,
  home: 'weekly' | 'monthly' | null = null,
): ResolvedResetInterval {
  return setting === 'auto' ? autoResetInterval(kind, rule, home) : setting;
}

/** The window the counts cover. Null bounds are open (a manual interval never reset). */
export interface MetricsPeriod {
  interval: ResolvedResetInterval;
  start: LocalDate | null;
  end: LocalDate | null;
}

/** The period containing `today`, starting no earlier than the last manual reset. */
export function metricsPeriod(
  interval: ResolvedResetInterval,
  today: LocalDate,
  resetOn: LocalDate | null,
): MetricsPeriod {
  let start: LocalDate | null = null;
  let end: LocalDate | null = null;
  if (interval === 'month') {
    start = startOfMonth(today);
    end = endOfMonth(today);
  } else if (interval === 'year') {
    const { year } = parts(today);
    start = fromParts(year, 1, 1);
    end = fromParts(year, 12, 31);
  }
  if (resetOn !== null) start = start === null ? resetOn : maxDate(start, resetOn);
  return { interval, start, end };
}
