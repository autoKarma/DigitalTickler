import { hrefFor } from '@app/router';
import { Page } from '@ui/Page/Page';
import { CalendarSettingsSection } from './CalendarSettingsSection';
import { CardsSettingsSection } from './CardsSettingsSection';
import { MetricsSettingsSection } from './MetricsSettingsSection';
import { TodaySettingsSection } from './TodaySettingsSection';
import styles from './Settings.module.css';

/**
 * Settings (part 7.3): one scrolling page with a short section per area (D-146). Every
 * change is saved at once. Colors, categories and backup come in 7.3b and 7.3c.
 */
export default function SettingsPage() {
  return (
    <Page title="Settings">
      <TodaySettingsSection />
      <CardsSettingsSection />
      <CalendarSettingsSection />
      <MetricsSettingsSection />
      <p className={styles.footer}>
        <a href={hrefFor('styleguide')}>Style guide</a>
      </p>
    </Page>
  );
}
