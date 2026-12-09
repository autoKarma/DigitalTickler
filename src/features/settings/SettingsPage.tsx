import { useEffect } from 'react';
import { hrefFor, settingsSectionFromHash, useHash } from '@app/router';
import { Page } from '@ui/Page/Page';
import { BackupSection } from './BackupSection';
import { CalendarSettingsSection } from './CalendarSettingsSection';
import { CardsSettingsSection } from './CardsSettingsSection';
import { CardTypesSection } from './CardTypesSection';
import { LayoutSettingsSection } from './LayoutSettingsSection';
import { MetricsSettingsSection } from './MetricsSettingsSection';
import { NudgesSettingsSection } from './NudgesSettingsSection';
import { StarterPacksSection } from './StarterPacksSection';
import { TabColorsSection } from './TabColorsSection';
import { TodaySettingsSection } from './TodaySettingsSection';
import styles from './Settings.module.css';

/**
 * Settings (part 7.3): one scrolling page with a short section per area (D-146). Every
 * change is saved at once. `#/settings/<section>` scrolls to a section and focuses its
 * heading (part 9.4, D-171).
 */
export default function SettingsPage() {
  const section = settingsSectionFromHash(useHash());
  useEffect(() => {
    if (!section) return;
    const heading = document.getElementById(`settings-${section}`);
    if (!heading) return;
    // (jsdom has no scrollIntoView.)
    if ('scrollIntoView' in heading) heading.scrollIntoView({ block: 'start' });
    heading.focus({ preventScroll: true });
  }, [section]);
  return (
    <Page title="Settings">
      <LayoutSettingsSection />
      <TodaySettingsSection />
      <CardsSettingsSection />
      <CardTypesSection />
      <TabColorsSection />
      <CalendarSettingsSection />
      <NudgesSettingsSection />
      <MetricsSettingsSection />
      <StarterPacksSection />
      <BackupSection />
      <p className={styles.footer}>
        <a href={hrefFor('styleguide')}>Style guide</a>
      </p>
    </Page>
  );
}
