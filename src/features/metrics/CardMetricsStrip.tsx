import { MetricsStrip } from '@ui/MetricsStrip/MetricsStrip';
import type { Card } from '@domain/model';
import { periodLabel } from './periodLabel';
import { useCardMetrics, type CardMetricsState } from './useCardMetrics';
import styles from './Metrics.module.css';

/**
 * A card's metrics strip (WL 7.5), from the store. Shows nothing until the records are
 * loaded, or when the card has no metrics (ideas, projects, drafts, metrics turned off).
 */
export function CardMetricsStrip({ card }: { card: Card }) {
  return <Strip state={useCardMetrics(card)} />;
}

function Strip({ state: { metrics, settings } }: { state: CardMetricsState }) {
  if (!metrics) return null;
  return (
    <MetricsStrip
      metrics={metrics}
      periodLabel={metrics.type === 'grid' ? periodLabel(metrics.period) : undefined}
      completeColor={settings.completeColor}
      skipColor={settings.skipColor}
      display={settings.display}
    />
  );
}

export interface EditableMetricsStripProps {
  card: Card;
  expanded: boolean;
  /** The id of the metrics settings panel the button opens. */
  controls: string;
  onToggle: () => void;
}

/**
 * The strip in the editor (D-096): a button that opens the card's metrics settings. It
 * still says something when the strip itself would be empty, so there's always a target.
 */
export function EditableMetricsStrip({
  card,
  expanded,
  controls,
  onToggle,
}: EditableMetricsStripProps) {
  const state = useCardMetrics(card);
  if (!state.supported) return null;
  const { metrics, settings } = state;
  let fallback: string | null = null;
  if (!settings.enabled) fallback = 'Metrics off';
  else if (metrics?.type === 'skips' && metrics.skipped === 0) fallback = 'Never skipped';
  else if (!metrics) fallback = 'Metrics';
  return (
    <button
      type="button"
      className={styles.stripButton}
      aria-expanded={expanded}
      aria-controls={controls}
      data-metrics-button=""
      onClick={onToggle}
    >
      <span className={styles.hidden}>Metrics settings: </span>
      {fallback === null ? (
        <Strip state={state} />
      ) : (
        <span className={styles.fallback}>{fallback}</span>
      )}
    </button>
  );
}
