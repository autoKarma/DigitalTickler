import type { CardMetrics, RoutineDay } from '@domain/metrics';
import type { MetricsSettings } from '@domain/model';
import type { ItemMetricsText } from '@features/today/RoutineCard';
import { metricsNumber } from '@ui/MetricsStrip/fit';
import type { StripCell } from '@ui/MetricsStrip/MetricsStrip';
import { periodLabel } from './periodLabel';

/** A routine day as a square: done or skipped when it's all one, else shaded (D-110). */
export function routineCell(day: RoutineDay): StripCell {
  if (day.state !== 'shaded') return { state: day.state };
  if (day.fraction === null) return { state: 'blank' };
  if (!day.open && day.fraction === 1) return { state: 'completed' };
  if (!day.open && day.fraction === 0) return { state: 'skipped' };
  return { state: 'partial', fraction: day.fraction, open: day.open };
}

/** Each item's numbers for its line on the routine card (D-110), by card id. */
export function itemMetricsText(
  items: ReadonlyMap<string, CardMetrics | null>,
  display: MetricsSettings['display'],
): Map<string, ItemMetricsText> {
  const texts = new Map<string, ItemMetricsText>();
  for (const [id, metrics] of items) {
    if (metrics?.type !== 'grid') continue;
    texts.set(id, {
      text: metricsNumber(metrics.completed, metrics.tracked, display),
      label: `${String(metrics.completed)} done, ${String(metrics.skipped)} skipped, ${periodLabel(metrics.period)}`,
    });
  }
  return texts;
}
