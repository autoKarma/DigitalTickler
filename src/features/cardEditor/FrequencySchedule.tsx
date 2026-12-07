import { useId, useState } from 'react';
import type { LocalDate, MonthlyPattern, RecurrenceRule, Weekday } from '@domain/model';
import { monthlySchedule, recurrenceSummary, weeklySchedule } from '@domain/recurrence';
import { Button } from '@ui/Button/Button';
import styles from './Filing.module.css';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
type Nth = Extract<MonthlyPattern, { by: 'nthWeekday' }>['nth'];
const NTH: { value: Nth; label: string }[] = [
  { value: 1, label: 'First' },
  { value: 2, label: 'Second' },
  { value: 3, label: 'Third' },
  { value: 4, label: 'Fourth' },
  { value: -1, label: 'Last' },
];

export interface FrequencyScheduleProps {
  /** Weekly or Monthly: which days the schedule can name. */
  frequency: 'weekly' | 'monthly';
  rule: RecurrenceRule | null;
  today: LocalDate;
  weekStart: Weekday;
  onChange: (rule: RecurrenceRule | null) => void;
}

/**
 * The optional schedule of a Weekly or Monthly card (Daily / Weekly / Monthly, D-174). With
 * none, the card waits behind its tab until the user pulls it to Today. With one ("Mondays",
 * "the 3rd", "the first Friday") it also comes to Today by itself on its day.
 */
export function FrequencySchedule({
  frequency,
  rule,
  today,
  weekStart,
  onChange,
}: FrequencyScheduleProps) {
  const [open, setOpen] = useState(rule !== null);
  const heading = useId();
  const hint = useId();

  if (!open) {
    return (
      <div className={styles.panel} data-picker="repeats">
        <Button
          variant="quiet"
          onClick={() => {
            setOpen(true);
          }}
        >
          Set a day (optional)
        </Button>
        <p className={styles.hint}>
          {frequency === 'weekly'
            ? 'Without a day, it waits behind Weekly until you pull it to Today.'
            : 'Without a day, it waits behind Monthly until you pull it to Today.'}
        </p>
      </div>
    );
  }

  return (
    <div
      className={styles.panel}
      role="group"
      aria-labelledby={heading}
      aria-describedby={hint}
      data-picker="repeats"
    >
      <span id={heading} className={styles.label}>
        {frequency === 'weekly' ? 'Every week on' : 'Every month on'}
      </span>
      {frequency === 'weekly' ? (
        <WeekDays rule={rule} today={today} weekStart={weekStart} onChange={onChange} />
      ) : (
        <MonthDay rule={rule} today={today} onChange={onChange} />
      )}
      <p id={hint} className={styles.hint} aria-live="polite">
        {rule === null
          ? 'No set day: it waits until you pull it to Today.'
          : `${recurrenceSummary(rule)}. It comes to Today by itself on its day.`}
      </p>
      <Button
        variant="quiet"
        onClick={() => {
          onChange(null);
          setOpen(false);
        }}
      >
        No set day
      </Button>
    </div>
  );
}

function WeekDays({
  rule,
  today,
  weekStart,
  onChange,
}: {
  rule: RecurrenceRule | null;
  today: LocalDate;
  weekStart: Weekday;
  onChange: (rule: RecurrenceRule | null) => void;
}) {
  const days = Array.from({ length: 7 }, (_, i) => ((weekStart + i) % 7) as Weekday);
  const selected = new Set(rule?.freq === 'weekly' ? (rule.byWeekday ?? []) : []);
  return (
    <div className={styles.days} role="group" aria-label="Days of the week">
      {days.map((day) => (
        <button
          key={day}
          type="button"
          className={styles.day}
          aria-pressed={selected.has(day)}
          aria-label={DAY_NAMES[day]}
          onClick={() => {
            const next = new Set(selected);
            if (next.has(day)) next.delete(day);
            else next.add(day);
            onChange(weeklySchedule([...next], today));
          }}
        >
          {DAY_NAMES[day]?.[0]}
        </button>
      ))}
    </div>
  );
}

function MonthDay({
  rule,
  today,
  onChange,
}: {
  rule: RecurrenceRule | null;
  today: LocalDate;
  onChange: (rule: RecurrenceRule | null) => void;
}) {
  const pattern = rule?.freq === 'monthly' ? rule.monthly : undefined;
  const by = pattern?.by ?? 'dayOfMonth';
  const set = (next: MonthlyPattern) => {
    onChange(monthlySchedule(next, today));
  };
  const day = pattern?.by === 'dayOfMonth' ? pattern.day : 1;
  const nth = pattern?.by === 'nthWeekday' ? pattern.nth : 1;
  const weekday = pattern?.by === 'nthWeekday' ? pattern.weekday : 1;
  return (
    <div className={styles.row}>
      <label className={styles.field}>
        <span className={styles.label}>On</span>
        <select
          className={styles.input}
          value={pattern === undefined ? '' : by}
          onChange={(event) => {
            if (event.target.value === 'dayOfMonth') set({ by: 'dayOfMonth', day });
            else set({ by: 'nthWeekday', nth, weekday });
          }}
        >
          {pattern === undefined && (
            <option value="" disabled>
              Choose…
            </option>
          )}
          <option value="dayOfMonth">A date</option>
          <option value="nthWeekday">A day of the week</option>
        </select>
      </label>
      {pattern?.by === 'dayOfMonth' && (
        <label className={styles.field}>
          <span className={styles.label}>Date</span>
          <select
            className={styles.input}
            value={day}
            onChange={(event) => {
              set({ by: 'dayOfMonth', day: Number(event.target.value) });
            }}
          >
            {Array.from({ length: 31 }, (_, i) => (
              <option key={i + 1} value={i + 1}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
      )}
      {pattern?.by === 'nthWeekday' && (
        <>
          <label className={styles.field}>
            <span className={styles.label}>Which</span>
            <select
              className={styles.input}
              value={nth}
              onChange={(event) => {
                set({ by: 'nthWeekday', nth: Number(event.target.value) as Nth, weekday });
              }}
            >
              {NTH.map((n) => (
                <option key={n.value} value={n.value}>
                  {n.label}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            <span className={styles.label}>Day</span>
            <select
              className={styles.input}
              value={weekday}
              onChange={(event) => {
                set({ by: 'nthWeekday', nth, weekday: Number(event.target.value) as Weekday });
              }}
            >
              {DAY_NAMES.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
    </div>
  );
}
