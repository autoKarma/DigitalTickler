/**
 * A card's metrics (WL 7.5; D-089): the squares in its bottom fifth and the numbers beside
 * them, computed from its completion records.
 *
 * - Daily and recurring cards get a grid: one cell per day the card was due in the current
 *   period (every day since it was filed for daily cards, each occurrence for recurring
 *   ones), plus any other day with a record (e.g. an occurrence done on a new date).
 * - A due day with no record is `blank` (WL 8.8: not counted as a miss); today is `today`
 *   until it is marked. Only completed and skipped days are counted.
 * - A skip that is only for now (a recurring card moved to before its next regular day,
 *   D-091) is `skippedForNow`: drawn differently (D-132), counted as a skip.
 * - One-time cards count their skips only. Ideas, projects and drafts have no metrics.
 */
import { pendingMove } from '../advance/actions';
import { isPausedOn } from '../advance/pause';
import type { Card } from '../model/card';
import type { CardKind } from '../model/category';
import type { CompletionRecord } from '../model/completion';
import type { LocalDate } from '../model/localDate';
import { resolveMetricsSettings, type MetricsSettings } from '../model/metrics';
import { occurrencesBetween } from '../recurrence/occurrences';
import { addDays, maxDate, minDate } from '../tabs/dates';
import { metricsPeriod, resolveResetInterval, type MetricsPeriod } from './interval';

export type MetricsCellState = 'completed' | 'skipped' | 'skippedForNow' | 'blank' | 'today';

export interface MetricsCell {
  date: LocalDate;
  state: MetricsCellState;
}

export interface GridMetrics {
  type: 'grid';
  period: MetricsPeriod;
  /** Oldest first. */
  cells: MetricsCell[];
  completed: number;
  skipped: number;
  /** Completed + skipped (D-088). */
  tracked: number;
  /** Whole percent completed of tracked; null while nothing is tracked. */
  percent: number | null;
}

export interface SkipMetrics {
  type: 'skips';
  skipped: number;
}

export type CardMetrics = GridMetrics | SkipMetrics;

export interface CardMetricsInput {
  card: Card;
  kind: CardKind | undefined;
  /** Records for this card (others are ignored), in any order. */
  records: readonly CompletionRecord[];
  /** The global metrics settings; the card's override is applied here. */
  settings: MetricsSettings;
  today: LocalDate;
}

/** Daily, recurring and one-time cards keep metrics; ideas and projects don't (WL 7.7). */
export function kindHasMetrics(kind: CardKind): boolean {
  return kind === 'daily' || kind === 'recurring' || kind === 'oneTime';
}

export function cardMetrics({
  card,
  kind,
  records,
  settings,
  today,
}: CardMetricsInput): CardMetrics | null {
  if (card.status === 'draft') return null;
  const resolved = resolveMetricsSettings(settings, card.metrics);
  if (!resolved.enabled) return null;
  const own = records.filter((r) => r.cardId === card.id && r.date <= today);
  const resetOn = card.metricsResetOn;

  if (kind === 'oneTime') {
    const skipped = own.filter(
      (r) => r.outcome === 'skipped' && (resetOn === null || r.date >= resetOn),
    ).length;
    return { type: 'skips', skipped };
  }
  if (kind !== 'daily' && kind !== 'recurring') return null;

  const interval = resolveResetInterval(resolved.resetInterval, kind, card.recurrence);
  const period = metricsPeriod(interval, today, resetOn);
  const last = period.end === null ? today : minDate(today, period.end);
  const inPeriod = (date: LocalDate) => period.start === null || date >= period.start;

  const latest = new Map<LocalDate, CompletionRecord>();
  for (const r of own) {
    if (!inPeriod(r.date)) continue;
    const seen = latest.get(r.date);
    if (!seen || r.recordedAt >= seen.recordedAt) latest.set(r.date, r);
  }

  // Paused days are left out: no squares, not counted (D-136).
  const due = dueDays(card, kind, period.start, last).filter(
    (date) => (date < today || card.status === 'active') && !isPausedOn(card, date),
  );
  const dates = [...new Set([...due, ...latest.keys()])].sort();

  let completed = 0;
  let skipped = 0;
  const forNow = kind === 'recurring' ? pendingMove(card, today) : null;
  const cells = dates.map((date): MetricsCell => {
    const outcome = latest.get(date)?.outcome;
    if (outcome === 'completed') completed += 1;
    if (outcome === 'skipped') skipped += 1;
    if (outcome === 'skipped' && date === forNow) return { date, state: 'skippedForNow' };
    return { date, state: outcome ?? (date === today ? 'today' : 'blank') };
  });
  const tracked = completed + skipped;
  return {
    type: 'grid',
    period,
    cells,
    completed,
    skipped,
    tracked,
    percent: tracked === 0 ? null : Math.round((completed * 100) / tracked),
  };
}

/** Days the card was due from `start` (or its first day) to `last`, oldest first. */
function dueDays(
  card: Card,
  kind: 'daily' | 'recurring',
  start: LocalDate | null,
  last: LocalDate,
): LocalDate[] {
  if (kind === 'daily') {
    if (card.filedOn === null) return [];
    const days: LocalDate[] = [];
    for (let date = clampStart(card.filedOn, start); date <= last; date = addDays(date, 1)) {
      days.push(date);
    }
    return days;
  }
  const rule = card.recurrence;
  if (!rule) return [];
  const from = clampStart(card.filedOn ?? rule.start, start);
  return from <= last ? occurrencesBetween(rule, from, last) : [];
}

function clampStart(first: LocalDate, start: LocalDate | null): LocalDate {
  return start === null ? first : maxDate(first, start);
}
