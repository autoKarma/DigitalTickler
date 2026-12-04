import { useMemo } from 'react';
import { RoutineMetricsStrip } from '@features/metrics/RoutineMetricsStrip';
import { itemMetricsText } from '@features/metrics/routineMetricsText';
import { useRoutineMetrics } from '@features/metrics/useRoutineMetrics';
import type { Card } from '@domain/model';
import { useAppStore } from '@state/index';
import { RoutineCard, type RoutineCardProps } from './RoutineCard';

/**
 * A routine card on Today with its metrics (part 5.3, D-110): each item's numbers at the
 * end of its line and the routine-wide squares at the bottom, counting every item of the
 * routine, ticked ones included.
 */
export function TodayRoutineCard(props: Omit<RoutineCardProps, 'metrics' | 'itemMetrics'>) {
  const cards = useAppStore((s) => s.cards);
  const { routine } = props;
  const members = useMemo(() => {
    const byId = new Map(cards.map((c) => [c.id, c]));
    return routine.cardIds.map((id) => byId.get(id)).filter((c): c is Card => c !== undefined);
  }, [cards, routine.cardIds]);
  const { items, routine: metrics, settings } = useRoutineMetrics(members);
  const itemMetrics = useMemo(
    () => itemMetricsText(items, settings.display),
    [items, settings.display],
  );
  return (
    <RoutineCard
      {...props}
      itemMetrics={itemMetrics}
      metrics={<RoutineMetricsStrip metrics={metrics} settings={settings} />}
    />
  );
}
