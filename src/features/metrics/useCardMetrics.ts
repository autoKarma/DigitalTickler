import { useEffect, useMemo } from 'react';
import {
  cardMetrics,
  covers,
  kindHasMetrics,
  metricsWindow,
  type CardMetrics,
} from '@domain/metrics';
import {
  kindOf,
  resolveMetricsSettings,
  type Card,
  type CardKind,
  type MetricsSettings,
} from '@domain/model';
import { useAppStore } from '@state/index';

export interface CardMetricsState {
  /** Undefined while the card's category is unknown. */
  kind: CardKind | undefined;
  /** The card's type keeps metrics (daily, recurring, one-time) and it isn't a draft. */
  supported: boolean;
  /** The global settings with the card's override applied. */
  settings: MetricsSettings;
  /** Null until the records are loaded, or when metrics are off. */
  metrics: CardMetrics | null;
}

/**
 * A card's metrics from the store: asks for its records when they aren't loaded yet
 * (D-092). Works on an edited, unsaved card too, so the editor previews changes.
 */
export function useCardMetrics(card: Card): CardMetricsState {
  const categories = useAppStore((s) => s.categories);
  const global = useAppStore((s) => s.settings.metrics);
  const today = useAppStore((s) => s.today);
  const weekStartsOn = useAppStore((s) => s.settings.weekStartsOn);
  const loaded = useAppStore((s) => s.metricsRecords[card.id]);
  const loadMetrics = useAppStore((s) => s.loadMetrics);
  const kind = kindOf(card.categoryId, categories);
  const window = useMemo(
    () => metricsWindow({ card, kind, settings: global, today }),
    [card, kind, global, today],
  );
  const ready = window !== null && loaded !== undefined && covers(loaded.from, window);
  useEffect(() => {
    if (window !== null && !ready) void loadMetrics([card.id]);
  }, [window, ready, loadMetrics, card.id]);
  const metrics = useMemo(
    () =>
      ready
        ? cardMetrics({
            card,
            kind,
            records: loaded.records,
            settings: global,
            today,
            weekStartsOn,
          })
        : null,
    [ready, card, kind, loaded, global, today, weekStartsOn],
  );
  const settings = useMemo(
    () => resolveMetricsSettings(global, card.metrics),
    [global, card.metrics],
  );
  return {
    kind,
    supported: kind !== undefined && kindHasMetrics(kind) && card.status !== 'draft',
    settings,
    metrics,
  };
}
