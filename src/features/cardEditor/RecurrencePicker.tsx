import { useId, useMemo, useState } from 'react';
import {
  isLocalDate,
  recurrenceProblems,
  type Frequency,
  type LocalDate,
  type MonthlyPattern,
  type RecurrenceRule,
  type Weekday,
} from '@domain/model';
import {
  customRule,
  matchingPreset,
  monthlyChoices,
  recurrencePresets,
  recurrenceSummary,
  restartFrom,
  withFrequency,
} from '@domain/recurrence';
import { formatShortDate } from './formatShortDate';
import styles from './Filing.module.css';

export interface RecurrencePickerProps {
  rule: RecurrenceRule | null;
  today: LocalDate;
  weekStart: Weekday;
  onChange: (rule: RecurrenceRule) => void;
}

const UNITS: Record<Frequency, [string, string]> = {
  daily: ['day', 'days'],
  weekly: ['week', 'weeks'],
  monthly: ['month', 'months'],
  yearly: ['year', 'years'],
};
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const monthlyLabel = (pattern: MonthlyPattern, start: LocalDate) =>
  recurrenceSummary({
    freq: 'monthly',
    interval: 1,
    monthly: pattern,
    start,
    end: { type: 'never' },
  }).replace('Monthly on ', 'On ');

const wholeNumber = (value: string) => Math.max(1, Math.floor(Number(value) || 1));

/**
 * How a recurring card repeats (WL 7.7.2.4–5), like Google Calendar: quick choices based on
 * today, or "Custom…" with every option. "Start on" is filled in with the first day that
 * fits, and can be changed.
 */
export function RecurrencePicker({ rule, today, weekStart, onChange }: RecurrencePickerProps) {
  const presets = useMemo(() => recurrencePresets(today, weekStart), [today, weekStart]);
  const preset = matchingPreset(rule, presets);
  const [custom, setCustom] = useState(rule !== null && preset === 'custom');
  const ids = { repeat: useId(), summary: useId() };

  // A new pattern moves "Start on" to the first day that fits it.
  const pattern = (next: RecurrenceRule) => {
    onChange(restartFrom(next, today));
  };

  const choose = (value: string) => {
    if (value === 'custom') {
      setCustom(true);
      if (!rule) pattern(customRule(today, weekStart));
      return;
    }
    const chosen = presets.find((p) => p.id === value);
    if (!chosen) return;
    setCustom(false);
    onChange(chosen.rule);
  };

  const showCustom = rule !== null && (custom || preset === 'custom');
  const problems = rule ? recurrenceProblems(rule) : [];

  return (
    <div className={styles.panel} role="group" aria-labelledby={ids.repeat} data-picker="repeats">
      <div className={styles.row}>
        <label className={styles.field}>
          <span id={ids.repeat} className={styles.label}>
            Repeats
          </span>
          <select
            className={styles.input}
            value={rule === null ? '' : showCustom ? 'custom' : preset}
            aria-describedby={ids.summary}
            onChange={(event) => {
              choose(event.target.value);
            }}
          >
            {rule === null && (
              <option value="" disabled>
                Choose…
              </option>
            )}
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {recurrenceSummary(p.rule)}
              </option>
            ))}
            <option value="custom">Custom…</option>
          </select>
        </label>
        {rule !== null && (
          <label className={styles.field}>
            <span className={styles.label}>Start on</span>
            <input
              type="date"
              className={styles.input}
              value={rule.start}
              onChange={(event) => {
                const value = event.target.value;
                if (isLocalDate(value)) onChange({ ...rule, start: value });
              }}
            />
          </label>
        )}
      </div>

      {showCustom && (
        <CustomRule rule={rule} weekStart={weekStart} onPattern={pattern} onChange={onChange} />
      )}

      <p id={ids.summary} className={styles.hint} aria-live="polite">
        {rule === null
          ? 'Choose how often it repeats.'
          : problems.some((p) => p.code === 'weekdayRequired')
            ? 'Pick at least one day of the week.'
            : problems.length > 0
              ? 'Check how often it repeats.'
              : `${recurrenceSummary(rule)}, starting ${formatShortDate(rule.start)}`}
      </p>
    </div>
  );
}

function CustomRule({
  rule,
  weekStart,
  onPattern,
  onChange,
}: {
  rule: RecurrenceRule;
  weekStart: Weekday;
  onPattern: (rule: RecurrenceRule) => void;
  onChange: (rule: RecurrenceRule) => void;
}) {
  const days = Array.from({ length: 7 }, (_, i) => ((weekStart + i) % 7) as Weekday);
  const selected = new Set(rule.byWeekday ?? []);
  const choices = monthlyChoices(rule.start);
  const monthly = JSON.stringify(rule.monthly ?? null);
  const name = useId();

  return (
    <div className={styles.custom}>
      <div className={styles.row}>
        <label className={styles.field}>
          <span className={styles.label}>Every</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            className={[styles.input, styles.number].join(' ')}
            value={rule.interval}
            onChange={(event) => {
              onPattern({ ...rule, interval: wholeNumber(event.target.value) });
            }}
          />
        </label>
        <label className={styles.field}>
          <span className={styles.label}>Unit</span>
          <select
            className={styles.input}
            value={rule.freq}
            onChange={(event) => {
              onPattern(withFrequency(rule, event.target.value as Frequency));
            }}
          >
            {(Object.keys(UNITS) as Frequency[]).map((freq) => (
              <option key={freq} value={freq}>
                {rule.interval === 1 ? UNITS[freq][0] : UNITS[freq][1]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {rule.freq === 'weekly' && (
        <div className={styles.days} role="group" aria-label="Repeat on">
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
                onPattern({ ...rule, byWeekday: [...next].sort() });
              }}
            >
              {DAY_NAMES[day]?.[0]}
            </button>
          ))}
        </div>
      )}

      {rule.freq === 'monthly' && (
        <label className={styles.field}>
          <span className={styles.label}>Which day</span>
          <select
            className={styles.input}
            value={monthly}
            onChange={(event) => {
              onPattern({ ...rule, monthly: JSON.parse(event.target.value) as MonthlyPattern });
            }}
          >
            {!choices.some((c) => JSON.stringify(c) === monthly) && rule.monthly && (
              <option value={monthly}>{monthlyLabel(rule.monthly, rule.start)}</option>
            )}
            {choices.map((c) => (
              <option key={JSON.stringify(c)} value={JSON.stringify(c)}>
                {monthlyLabel(c, rule.start)}
              </option>
            ))}
          </select>
        </label>
      )}

      <fieldset className={styles.ends}>
        <legend className={styles.label}>Ends</legend>
        <label className={styles.choice}>
          <input
            type="radio"
            name={name}
            checked={rule.end.type === 'never'}
            onChange={() => {
              onChange({ ...rule, end: { type: 'never' } });
            }}
          />
          Never
        </label>
        <label className={styles.choice}>
          <input
            type="radio"
            name={name}
            checked={rule.end.type === 'until'}
            onChange={() => {
              onChange({ ...rule, end: { type: 'until', date: rule.start } });
            }}
          />
          On
          <input
            type="date"
            className={styles.input}
            aria-label="End date"
            min={rule.start}
            disabled={rule.end.type !== 'until'}
            value={rule.end.type === 'until' ? rule.end.date : ''}
            onChange={(event) => {
              const value = event.target.value;
              if (isLocalDate(value)) onChange({ ...rule, end: { type: 'until', date: value } });
            }}
          />
        </label>
        <label className={styles.choice}>
          <input
            type="radio"
            name={name}
            checked={rule.end.type === 'count'}
            onChange={() => {
              onChange({ ...rule, end: { type: 'count', count: 10 } });
            }}
          />
          After
          <input
            type="number"
            inputMode="numeric"
            min={1}
            className={[styles.input, styles.number].join(' ')}
            aria-label="Number of times"
            disabled={rule.end.type !== 'count'}
            value={rule.end.type === 'count' ? rule.end.count : ''}
            onChange={(event) => {
              onChange({ ...rule, end: { type: 'count', count: wholeNumber(event.target.value) } });
            }}
          />
          times
        </label>
      </fieldset>
    </div>
  );
}
