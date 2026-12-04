import { useEffect, useMemo } from 'react';
import { cardMetrics, covers, metricsWindow } from '@domain/metrics';
import { kindOf, resolveMetricsSettings, type Card } from '@domain/model';
import { useAppStore } from '@state/index';
import { MetricsStrip } from '@ui/MetricsStrip/MetricsStrip';
import { periodLabel } from './periodLabel';

/**
 * A card's metrics strip (WL 7.5), from the store: it asks for the card's records when they
 * aren't loaded yet (D-092) and shows nothing until they are, or when the card has no
 * metrics (ideas, projects, drafts, metrics turned off).
 */
export function CardMetricsStrip({ card }: { card: Card }) {
  const categories = useAppStore((s) => s.categories);
  const settings = useAppStore((s) => s.settings.metrics);
  const today = useAppStore((s) => s.today);
  const loaded = useAppStore((s) => s.metricsRecords[card.id]);
  const loadMetrics = useAppStore((s) => s.loadMetrics);
  const kind = kindOf(card.categoryId, categories);
  const window = useMemo(
    () => metricsWindow({ card, kind, settings, today }),
    [card, kind, settings, today],
  );
  const ready = window !== null && loaded !== undefined && covers(loaded.from, window);
  useEffect(() => {
    if (window !== null && !ready) void loadMetrics([card.id]);
  }, [window, ready, loadMetrics, card.id]);
  const metrics = useMemo(
    () => (ready ? cardMetrics({ card, kind, records: loaded.records, settings, today }) : null),
    [ready, card, kind, loaded, settings, today],
  );
  if (!metrics) return null;
  const colors = resolveMetricsSettings(settings, card.metrics);
  return (
    <MetricsStrip
      metrics={metrics}
      periodLabel={metrics.type === 'grid' ? periodLabel(metrics.period) : undefined}
      completeColor={colors.completeColor}
      skipColor={colors.skipColor}
    />
  );
}
