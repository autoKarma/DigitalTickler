import { useId } from 'react';
import {
  METRICS_DISPLAYS,
  RESET_INTERVALS,
  withMetricsOverride,
  type Card,
  type CardKind,
  type LocalDate,
  type MetricsDisplay,
  type MetricsSettings,
  type ResetInterval,
} from '@domain/model';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { Button } from '@ui/Button/Button';
import { SwatchPicker } from '@ui/SwatchPicker/SwatchPicker';
import {
  AS_IN_SETTINGS,
  completeChoices,
  DEFAULT_COLOR,
  DISPLAY_LABELS,
  GLOBAL_COLOR,
  INTERVAL_LABELS,
  skipChoices,
} from './wording';
import styles from './Metrics.module.css';

export interface MetricsPanelProps {
  id: string;
  card: Card;
  kind: CardKind;
  /** The global metrics settings, which "As in Settings" follows. */
  global: MetricsSettings;
  today: LocalDate;
  /** The card's reset date as saved, so a reset not yet saved can be undone. */
  savedResetOn: LocalDate | null;
  /** Changes go into the edited card; Save keeps them (D-098). */
  onChange: (patch: Pick<Card, 'metrics'> | Pick<Card, 'metricsResetOn'>) => void;
}

/**
 * A card's metrics settings (WL 7.5; D-096), opened by tapping the strip in the editor.
 * Every setting can follow the global one or be the card's own.
 */
export function MetricsPanel({
  id,
  card,
  kind,
  global,
  today,
  savedResetOn,
  onChange,
}: MetricsPanelProps) {
  const heading = useId();
  const override = card.metrics ?? {};
  const set = <K extends keyof MetricsSettings>(key: K, value: MetricsSettings[K] | undefined) => {
    onChange({ metrics: withMetricsOverride(card.metrics, key, value) });
  };
  const enabled = override.enabled ?? global.enabled;
  const grid = kind !== 'oneTime';

  return (
    <section id={id} className={styles.panel} aria-labelledby={heading}>
      <h3 id={heading} className={styles.heading}>
        Metrics for this card
      </h3>
      <label className={styles.field}>
        <span className={styles.label}>Show metrics</span>
        <select
          className={styles.select}
          value={override.enabled === undefined ? '' : String(override.enabled)}
          onChange={(event) => {
            const value = event.target.value;
            set('enabled', value === '' ? undefined : value === 'true');
          }}
        >
          <option value="">
            {AS_IN_SETTINGS}: {global.enabled ? 'shown' : 'hidden'}
          </option>
          <option value="true">Shown</option>
          <option value="false">Hidden</option>
        </select>
      </label>

      {enabled && grid && (
        <>
          <label className={styles.field}>
            <span className={styles.label}>Start counting again</span>
            <select
              className={styles.select}
              value={override.resetInterval ?? ''}
              onChange={(event) => {
                const value = event.target.value;
                set('resetInterval', value === '' ? undefined : (value as ResetInterval));
              }}
            >
              <option value="">
                {AS_IN_SETTINGS}: {INTERVAL_LABELS[global.resetInterval]}
              </option>
              {RESET_INTERVALS.map((interval) => (
                <option key={interval} value={interval}>
                  {INTERVAL_LABELS[interval]}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span className={styles.label}>Show the numbers as</span>
            <select
              className={styles.select}
              value={override.display ?? ''}
              onChange={(event) => {
                const value = event.target.value;
                set('display', value === '' ? undefined : (value as MetricsDisplay));
              }}
            >
              <option value="">
                {AS_IN_SETTINGS}: {DISPLAY_LABELS[global.display]}
              </option>
              {METRICS_DISPLAYS.map((display) => (
                <option key={display} value={display}>
                  {DISPLAY_LABELS[display]}
                </option>
              ))}
            </select>
          </label>
          <CardColor
            legend="Done squares"
            choices={completeChoices}
            value={override.completeColor}
            onChange={(color) => {
              set('completeColor', color);
            }}
          />
          <CardColor
            legend="Skipped squares"
            choices={skipChoices}
            value={override.skipColor}
            onChange={(color) => {
              set('skipColor', color);
            }}
          />
        </>
      )}

      {enabled && (
        <ResetNow
          resetOn={card.metricsResetOn}
          savedResetOn={savedResetOn}
          today={today}
          onChange={(metricsResetOn) => {
            onChange({ metricsResetOn });
          }}
        />
      )}
    </section>
  );
}

/** undefined = as in Settings, null = the default shade, or a color. */
function CardColor({
  legend,
  choices,
  value,
  onChange,
}: {
  legend: string;
  choices: typeof completeChoices;
  value: string | null | undefined;
  onChange: (color: string | null | undefined) => void;
}) {
  return (
    <SwatchPicker
      legend={legend}
      choices={[GLOBAL_COLOR, DEFAULT_COLOR, ...choices]}
      value={value === undefined ? GLOBAL_COLOR.id : (value ?? DEFAULT_COLOR.id)}
      custom
      onChange={(picked) => {
        if (picked === GLOBAL_COLOR.id) onChange(undefined);
        else if (picked === DEFAULT_COLOR.id) onChange(null);
        else onChange(picked);
      }}
    />
  );
}

function ResetNow({
  resetOn,
  savedResetOn,
  today,
  onChange,
}: {
  resetOn: LocalDate | null;
  savedResetOn: LocalDate | null;
  today: LocalDate;
  onChange: (resetOn: LocalDate | null) => void;
}) {
  const pending = resetOn !== savedResetOn;
  let hint: string;
  if (pending) hint = 'The counts start again from today when you save.';
  else if (resetOn === today) hint = 'Reset today.';
  else if (resetOn !== null) hint = `Last reset ${formatShortDate(resetOn)}.`;
  else hint = 'Start the counts again from today.';
  return (
    <div className={styles.reset}>
      {pending ? (
        <Button
          size="small"
          variant="quiet"
          onClick={() => {
            onChange(savedResetOn);
          }}
        >
          Undo reset
        </Button>
      ) : (
        <Button
          size="small"
          disabled={resetOn === today}
          onClick={() => {
            onChange(today);
          }}
        >
          Reset now
        </Button>
      )}
      <p className={styles.hint} aria-live="polite">
        {hint}
      </p>
    </div>
  );
}
