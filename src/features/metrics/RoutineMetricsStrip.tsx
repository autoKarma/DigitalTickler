import type { RoutineMetrics } from '@domain/metrics';
import type { MetricsSettings } from '@domain/model';
import { MetricsStrip } from '@ui/MetricsStrip/MetricsStrip';
import { periodLabel } from './periodLabel';
import { routineCell } from './routineMetricsText';

/**
 * The routine-wide metrics in the routine card's bottom strip (WL 7.7.1.7; D-110): a square
 * per day, darker the more of the routine was done, and items completed over tracked.
 */
export function RoutineMetricsStrip({
  metrics,
  settings,
}: {
  metrics: RoutineMetrics | null;
  settings: MetricsSettings;
}) {
  if (!metrics) return null;
  return (
    <MetricsStrip
      metrics={{ ...metrics, cells: metrics.cells.map(routineCell) }}
      periodLabel={periodLabel(metrics.period)}
      completeColor={settings.completeColor}
      skipColor={settings.skipColor}
      display={settings.display}
    />
  );
}
