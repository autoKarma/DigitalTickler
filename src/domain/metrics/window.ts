/**
 * Which of a card's completion records its metrics need (D-092): the strip loads only
 * those, so a card's history isn't read in full every time it's shown.
 */
import type { Card } from '../model/card';
import type { CardKind } from '../model/category';
import type { LocalDate } from '../model/localDate';
import { resolveMetricsSettings, type MetricsSettings } from '../model/metrics';
import { isFrequencyTab } from '../tabs/broad';
import { metricsPeriod, resolveResetInterval } from './interval';

/** Records dated `from` onwards are needed; null = every record (a manual period). */
export interface MetricsWindow {
  from: LocalDate | null;
}

export interface MetricsWindowInput {
  card: Card;
  kind: CardKind | undefined;
  /** The global metrics settings; the card's override is applied here. */
  settings: MetricsSettings;
  today: LocalDate;
}

/** The records `cardMetrics` reads for this card today, or null when it has no metrics. */
export function metricsWindow({
  card,
  kind,
  settings,
  today,
}: MetricsWindowInput): MetricsWindow | null {
  if (card.status === 'draft') return null;
  const resolved = resolveMetricsSettings(settings, card.metrics);
  if (!resolved.enabled) return null;
  if (kind === 'oneTime') return { from: card.metricsResetOn };
  if (kind !== 'daily' && kind !== 'recurring') return null;
  const home = isFrequencyTab(card.tabId) ? card.tabId : null;
  const interval = resolveResetInterval(resolved.resetInterval, kind, card.recurrence, home);
  return { from: metricsPeriod(interval, today, card.metricsResetOn).start };
}

/** Whether records loaded from `loadedFrom` (null = all) include everything `needed` asks. */
export function covers(loadedFrom: LocalDate | null, needed: MetricsWindow): boolean {
  if (loadedFrom === null) return true;
  return needed.from !== null && loadedFrom <= needed.from;
}
