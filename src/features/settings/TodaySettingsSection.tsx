import {
  CARDS_PER_VIEW_MAX,
  CARDS_PER_VIEW_MIN,
  ROUTINE_TEXT_SIZES,
  type RoutineTextSize,
} from '@domain/model';
import { useAppStore } from '@state/index';
import { Stepper } from '@ui/Stepper/Stepper';
import styles from './Settings.module.css';

const TEXT_SIZE_LABELS: Record<RoutineTextSize, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};

/** Today: cards on one screen (WL 8.1), the gaps (D-081) and routine text size (D-108). */
export function TodaySettingsSection() {
  const cardsPerView = useAppStore((s) => s.settings.cardsPerView);
  const autoCondense = useAppStore((s) => s.settings.autoCondense);
  const routineTextSize = useAppStore((s) => s.settings.routineTextSize);
  const updateSettings = useAppStore((s) => s.updateSettings);
  return (
    <section className={styles.section} aria-labelledby="settings-today">
      <h2 id="settings-today" className={styles.heading}>
        Today
      </h2>
      <div className={styles.group}>
        <div className={styles.field}>
          <Stepper
            label="Cards on one screen"
            unit={cardsPerView === 1 ? 'card' : 'cards'}
            value={cardsPerView}
            min={CARDS_PER_VIEW_MIN}
            max={CARDS_PER_VIEW_MAX}
            onChange={(value) => void updateSettings({ cardsPerView: value })}
          />
          <span className={styles.hint}>
            Cards on Today and in an open folder are sized so this many fit. The rest scroll.
          </span>
        </div>
      </div>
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
      <div className={styles.group}>
        <div className={styles.field}>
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
          <span className={styles.hint}>
            Bigger text fits fewer items, so long routines take two or three card slots sooner.
          </span>
        </div>
      </div>
    </section>
  );
}
