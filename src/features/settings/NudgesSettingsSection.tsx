import { HARD_TO_START_SKIPS_MAX, HARD_TO_START_SKIPS_MIN } from '@domain/model';
import { useAppStore } from '@state/index';
import { Stepper } from '@ui/Stepper/Stepper';
import styles from './Settings.module.css';

/** The heading's id; `#/settings/nudges` scrolls to it (part 9.4, D-171). */
export const NUDGES_SECTION = 'nudges';

/**
 * Nudges (part 9.4, D-171): the "hard to start" question (WL 8.10), on or off, and after how
 * many skips. The question's "Change" link opens Settings here.
 */
export function NudgesSettingsSection() {
  const nudge = useAppStore((s) => s.settings.hardToStart);
  const updateSettings = useAppStore((s) => s.updateSettings);
  return (
    <section className={styles.section} aria-labelledby={`settings-${NUDGES_SECTION}`}>
      <h2 id={`settings-${NUDGES_SECTION}`} className={styles.heading} tabIndex={-1}>
        Nudges
      </h2>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={nudge.ask}
          onChange={(event) =>
            void updateSettings({ hardToStart: { ...nudge, ask: event.target.checked } })
          }
        />
        <span>
          Ask when a card looks hard to start
          <span className={styles.hint}>
            After a card is skipped several times, offer to break it into smaller tasks or make it a
            project.
          </span>
        </span>
      </label>
      {nudge.ask && (
        <div className={styles.group}>
          <div className={styles.field}>
            <Stepper
              label="Ask after"
              unit={nudge.afterSkips === 1 ? 'skip' : 'skips'}
              value={nudge.afterSkips}
              min={HARD_TO_START_SKIPS_MIN}
              max={HARD_TO_START_SKIPS_MAX}
              onChange={(value) =>
                void updateSettings({ hardToStart: { ...nudge, afterSkips: value } })
              }
            />
            <span className={styles.hint}>
              Skips since the card was last done or last asked about.
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
