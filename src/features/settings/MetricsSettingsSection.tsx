import { useId } from 'react';
import {
  METRICS_DISPLAYS,
  RESET_INTERVALS,
  type MetricsDisplay,
  type MetricsSettings,
  type ResetInterval,
} from '@domain/model';
import { useAppStore } from '@state/index';
import { SwatchPicker } from '@ui/SwatchPicker/SwatchPicker';
import {
  completeChoices,
  DEFAULT_COLOR,
  DISPLAY_LABELS,
  INTERVAL_LABELS,
  skipChoices,
} from '@features/metrics/wording';
import styles from './Settings.module.css';

/**
 * The global metrics settings (WL 7.5; part 4.3). A card can override each of them from
 * its strip in the editor (D-096). Changes are saved at once, like the rest of Settings.
 */
export function MetricsSettingsSection() {
  const intervalHint = useId();
  const metrics = useAppStore((s) => s.settings.metrics);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const set = (changes: Partial<MetricsSettings>) =>
    void updateSettings({ metrics: { ...metrics, ...changes } });

  return (
    <section className={styles.section} aria-labelledby="settings-metrics">
      <h2 id="settings-metrics" className={styles.heading}>
        Metrics
      </h2>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={metrics.enabled}
          onChange={(event) => {
            set({ enabled: event.target.checked });
          }}
        />
        <span>
          Show metrics on cards
          <span className={styles.hint}>
            The squares and numbers at the bottom of each card. Tap the strip in a card’s editor to
            change these for that card.
          </span>
        </span>
      </label>
      {metrics.enabled && (
        <div className={styles.group}>
          <div className={styles.field}>
            <label className={styles.field}>
              <span className={styles.label}>Start counting again</span>
              <select
                className={styles.select}
                aria-describedby={intervalHint}
                value={metrics.resetInterval}
                onChange={(event) => {
                  set({ resetInterval: event.target.value as ResetInterval });
                }}
              >
                {RESET_INTERVALS.map((interval) => (
                  <option key={interval} value={interval}>
                    {INTERVAL_LABELS[interval]}
                  </option>
                ))}
              </select>
            </label>
            <span id={intervalHint} className={styles.hint}>
              Auto: every month for daily cards and cards due several times a week, every year for
              weekly and monthly ones, and only when you reset for rarer ones.
            </span>
          </div>
          <label className={styles.field}>
            <span className={styles.label}>Show the numbers as</span>
            <select
              className={styles.select}
              value={metrics.display}
              onChange={(event) => {
                set({ display: event.target.value as MetricsDisplay });
              }}
            >
              {METRICS_DISPLAYS.map((display) => (
                <option key={display} value={display}>
                  {DISPLAY_LABELS[display]}
                </option>
              ))}
            </select>
          </label>
          <SwatchPicker
            legend="Done squares"
            choices={[DEFAULT_COLOR, ...completeChoices]}
            value={metrics.completeColor ?? DEFAULT_COLOR.id}
            custom
            onChange={(picked) => {
              set({ completeColor: picked === DEFAULT_COLOR.id ? null : picked });
            }}
          />
          <SwatchPicker
            legend="Skipped squares"
            choices={[DEFAULT_COLOR, ...skipChoices]}
            value={metrics.skipColor ?? DEFAULT_COLOR.id}
            custom
            onChange={(picked) => {
              set({ skipColor: picked === DEFAULT_COLOR.id ? null : picked });
            }}
          />
          <p className={styles.hint}>
            Default: a darker shade of each card’s color for done days, and a soft gray for skipped
            ones.
          </p>
        </div>
      )}
    </section>
  );
}
