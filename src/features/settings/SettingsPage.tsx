import { hrefFor } from '@app/router';
import { useAppStore } from '@state/index';
import { Page } from '@ui/Page/Page';
import { MetricsSettingsSection } from './MetricsSettingsSection';
import styles from './Settings.module.css';

/** Settings (part 7.3). For now: the Today gaps (D-081), metrics (4.3) and a link to the style guide. */
export default function SettingsPage() {
  const autoCondense = useAppStore((s) => s.settings.autoCondense);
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
      </section>
      <MetricsSettingsSection />
      <p>More settings are coming soon.</p>
      <p>
        <a href={hrefFor('styleguide')}>Style guide</a>
      </p>
    </Page>
  );
}
