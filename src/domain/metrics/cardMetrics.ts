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
 * - A Weekly or Monthly card with no set day (Daily / Weekly / Monthly, D-175) has one cell
 *   per week or month since it was filed, dated by the period's first day: done if it was
 *   done that week or month, else skipped if it was skipped, else blank (`today` for the
 *   current one).
 * - One-time cards count their skips only. Ideas, projects and drafts have no metrics.
 */
import { pendingMove } from '../advance/actions';
import { periodStart } from '../advance/frequency';
import { isPausedOn } from '../advance/pause';
import type { Card } from '../model/card';
import type { CardKind } from '../model/category';
import type { CompletionRecord } from '../model/completion';
import type { LocalDate } from '../model/localDate';
import type { Weekday } from '../model/recurrence';
import { resolveMetricsSettings, type MetricsSettings } from '../model/metrics';
import { occurrencesBetween } from '../recurrence/occurrences';
import { isFrequencyTab, type FrequencyTabId } from '../tabs/broad';
import { addDays, addMonths, maxDate, minDate } from '../tabs/dates';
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
  /** Where a week starts, for a Weekly card with no set day (D-175). Default Sunday. */
  weekStartsOn?: Weekday;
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
  weekStartsOn = 0,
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

  const home = kind === 'recurring' && isFrequencyTab(card.tabId) ? card.tabId : null;
  const interval = resolveResetInterval(resolved.resetInterval, kind, card.recurrence, home);
  const period = metricsPeriod(interval, today, resetOn);
  if (home !== null && card.recurrence === null) {
    return periodGrid(card, home, own, period, today, weekStartsOn);
  }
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
  return gridOf(period, cells, completed, skipped);
}

function gridOf(
  period: MetricsPeriod,
  cells: MetricsCell[],
  completed: number,
  skipped: number,
): GridMetrics {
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

/**
 * Weeks or months done (D-175): a cell per week or month from when the card was filed (or
 * the period's start) to this one. Done that week or month wins over a skip; paused days
 * don't count, and a week or month paused all through is left out.
 */
function periodGrid(
  card: Card,
  home: FrequencyTabId,
  own: readonly CompletionRecord[],
  period: MetricsPeriod,
  today: LocalDate,
  weekStartsOn: Weekday,
): GridMetrics {
  const next = (date: LocalDate) => (home === 'weekly' ? addDays(date, 7) : addMonths(date, 1));
  const inPeriod = (date: LocalDate) => period.start === null || date >= period.start;
  const records = own.filter((r) => inPeriod(r.date) && !isPausedOn(card, r.date));
  const first = card.filedOn ?? records.map((r) => r.date).sort()[0] ?? today;
  const from = periodStart(home, clampStart(first, period.start), weekStartsOn);
  const current = periodStart(home, today, weekStartsOn);
  let completed = 0;
  let skipped = 0;
  const cells: MetricsCell[] = [];
  for (let start = from; start <= current; start = next(start)) {
    const end = minDate(addDays(next(start), -1), today);
    const inside = records.filter((r) => r.date >= start && r.date <= end);
    if (inside.length === 0 && pausedThrough(card, maxDate(start, from), end)) continue;
    if (inside.some((r) => r.outcome === 'completed')) {
      completed += 1;
      cells.push({ date: start, state: 'completed' });
    } else if (inside.some((r) => r.outcome === 'skipped')) {
      skipped += 1;
      cells.push({ date: start, state: 'skipped' });
    } else {
      cells.push({ date: start, state: start === current ? 'today' : 'blank' });
    }
  }
  return gridOf(period, cells, completed, skipped);
}

function pausedThrough(card: Card, start: LocalDate, end: LocalDate): boolean {
  for (let date = start; date <= end; date = addDays(date, 1)) {
    if (!isPausedOn(card, date)) return false;
  }
  return true;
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
