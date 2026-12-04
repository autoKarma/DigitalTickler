import { hrefFor } from '@app/router';
import { ROUTINE_TEXT_SIZES, type RoutineTextSize } from '@domain/model';
import { useAppStore } from '@state/index';
import { Page } from '@ui/Page/Page';
import { MetricsSettingsSection } from './MetricsSettingsSection';
import styles from './Settings.module.css';

const TEXT_SIZE_LABELS: Record<RoutineTextSize, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};

/**
 * Settings (part 7.3). For now: the Today gaps (D-081), routine text size (D-108), metrics
 * (4.3) and a link to the style guide.
 */
export default function SettingsPage() {
  const autoCondense = useAppStore((s) => s.settings.autoCondense);
  const routineTextSize = useAppStore((s) => s.settings.routineTextSize);
  const updateSettings = useAppStore((s) => s.updateSettings);
  return (
    <Page title="Settings">
      <section className={styles.section} aria-labelledby="settings-today">
        <h2 id="settings-today" className={styles.heading}>
          Today
        </h2>
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={!autoCondense}
            onChange={(event) => void updateSettings({ autoCondense: !event.target.checked })}
          />
          <span>
            Leave a gap where completed cards were
            <span className={styles.hint}>
              Off: the other cards move up at once. Skipped cards never leave a gap.
            </span>
          </span>
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Text size on routine cards</span>
          <select
            className={styles.select}
            value={routineTextSize}
            onChange={(event) =>
              void updateSettings({ routineTextSize: event.target.value as RoutineTextSize })
            }
          >
            {ROUTINE_TEXT_SIZES.map((size) => (
              <option key={size} value={size}>
                {TEXT_SIZE_LABELS[size]}
              </option>
            ))}
          </select>
        </label>
        <p className={styles.hint}>
          Bigger text fits fewer items, so long routines take two or three card slots sooner.
        </p>
      </section>
      <MetricsSettingsSection />
      <p>More settings are coming soon.</p>
      <p>
        <a href={hrefFor('styleguide')}>Style guide</a>
      </p>
    </Page>
  );
}
