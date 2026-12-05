import { hrefFor } from '@app/router';
import { Page } from '@ui/Page/Page';
import { BackupSection } from './BackupSection';
import { CalendarSettingsSection } from './CalendarSettingsSection';
import { CardsSettingsSection } from './CardsSettingsSection';
import { CardTypesSection } from './CardTypesSection';
import { MetricsSettingsSection } from './MetricsSettingsSection';
import { TabColorsSection } from './TabColorsSection';
import { TodaySettingsSection } from './TodaySettingsSection';
import styles from './Settings.module.css';

/**
 * Settings (part 7.3): one scrolling page with a short section per area (D-146). Every
 * change is saved at once.
 */
export default function SettingsPage() {
  return (
    <Page title="Settings">
      <TodaySettingsSection />
      <CardsSettingsSection />
      <CardTypesSection />
      <TabColorsSection />
      <CalendarSettingsSection />
      <MetricsSettingsSection />
      <BackupSection />
      <p className={styles.footer}>
        <a href={hrefFor('styleguide')}>Style guide</a>
      </p>
    </Page>
  );
}
