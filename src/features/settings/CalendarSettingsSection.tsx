import type { Weekday } from '@domain/model';
import { useAppStore } from '@state/index';
import styles from './Settings.module.css';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function DaySelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Weekday;
  onChange: (day: Weekday) => void;
}) {
  return (
    <label className={styles.field}>
      <span className={styles.label}>{label}</span>
      <select
        className={styles.select}
        value={value}
        onChange={(event) => {
          onChange(Number(event.target.value) as Weekday);
        }}
      >
        {DAY_NAMES.map((name, day) => (
          <option key={name} value={day}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Calendar: week start, review day (WL 8.9) and the Jan–Dec tabs (WL 6.5, D-053, D-145). */
export function CalendarSettingsSection() {
  const weekStartsOn = useAppStore((s) => s.settings.weekStartsOn);
  const reviewDay = useAppStore((s) => s.settings.reviewDay);
  const showMonthTabs = useAppStore((s) => s.settings.showMonthTabs);
  // Classic always has its month tabs and no Next week tab (D-172).
  const classic = useAppStore((s) => s.settings.mode === 'classic');
  const updateSettings = useAppStore((s) => s.updateSettings);
  return (
    <section className={styles.section} aria-labelledby="settings-calendar">
      <h2 id="settings-calendar" className={styles.heading}>
        Calendar
      </h2>
      <div className={styles.group}>
        <div className={styles.field}>
          <DaySelect
            label="Week starts on"
            value={weekStartsOn}
            onChange={(day) => void updateSettings({ weekStartsOn: day })}
          />
          <span className={styles.hint}>
            {classic
              ? 'Sets the day a week begins.'
              : 'Sets the order of the day tabs and the day Next week begins.'}
          </span>
        </div>
        <div className={styles.field}>
          <DaySelect
            label="Weekly review day"
            value={reviewDay}
            onChange={(day) => void updateSettings({ reviewDay: day })}
          />
          <span className={styles.hint}>
            The day to look back on the week and plan the next. The weekly review itself comes in a
            later update.
          </span>
        </div>
      </div>
      {!classic && (
        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={showMonthTabs}
            onChange={(event) => void updateSettings({ showMonthTabs: event.target.checked })}
          />
          <span>
            A tab for each month
            <span className={styles.hint}>
              Off: cards due more than a month ahead go behind the seasons. Cards you filed behind a
              month wait behind its season until you turn this on again.
            </span>
          </span>
        </label>
      )}
    </section>
  );
}
