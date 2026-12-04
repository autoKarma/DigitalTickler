import { useEffect, useMemo } from 'react';
import {
  cardMetrics,
  covers,
  metricsWindow,
  routineMetrics,
  type CardMetrics,
  type RoutineMetrics,
} from '@domain/metrics';
import { kindOf, type Card, type MetricsSettings } from '@domain/model';
import { useAppStore } from '@state/index';

export interface RoutineMetricsState {
  /** Each item's own metrics, by card id (null while loading, or with metrics off). */
  items: ReadonlyMap<string, CardMetrics | null>;
  /** The routine-wide metrics; null until every item's records are in. */
  routine: RoutineMetrics | null;
  /** The global settings: the routine has no settings of its own. */
  settings: MetricsSettings;
}

/**
 * A routine's metrics from the store (part 5.3, D-110): every item's metrics, loading the
 * records they need (D-092), and the routine-wide squares built from them.
 */
export function useRoutineMetrics(cards: readonly Card[]): RoutineMetricsState {
  const categories = useAppStore((s) => s.categories);
  const settings = useAppStore((s) => s.settings.metrics);
  const today = useAppStore((s) => s.today);
  const records = useAppStore((s) => s.metricsRecords);
  const loadMetrics = useAppStore((s) => s.loadMetrics);

  const wanted = useMemo(
    () =>
      cards.map((card) => {
        const kind = kindOf(card.categoryId, categories);
        return { card, kind, window: metricsWindow({ card, kind, settings, today }) };
      }),
    [cards, categories, settings, today],
  );
  const missing = wanted
    .filter(({ card, window }) => {
      if (window === null) return false;
      const loaded = records[card.id];
      return loaded === undefined || !covers(loaded.from, window);
    })
    .map(({ card }) => card.id)
    .join(' ');
  useEffect(() => {
    if (missing !== '') void loadMetrics(missing.split(' '));
  }, [missing, loadMetrics]);

  return useMemo(() => {
    const items = new Map<string, CardMetrics | null>();
    for (const { card, kind, window } of wanted) {
      const loaded = records[card.id];
      const ready = window !== null && loaded !== undefined && covers(loaded.from, window);
      items.set(
        card.id,
        ready ? cardMetrics({ card, kind, records: loaded.records, settings, today }) : null,
      );
    }
    const routine = missing === '' ? routineMetrics([...items.values()], today) : null;
    return { items, routine, settings };
  }, [wanted, records, settings, today, missing]);
}
