import { useId } from 'react';
import { isLocalDate, type CardKind, type LocalDate, type Tab, type TabId } from '@domain/model';
import { Button } from '@ui/Button/Button';
import { formatShortDate } from './formatShortDate';
import styles from './Filing.module.css';

export interface DatePickerProps {
  kind: CardKind;
  date: LocalDate | null;
  tabId: TabId | null;
  /** The tab File would use now (from the date, the tab or the type's default). */
  preview: Tab | undefined;
  today: LocalDate;
  /** A date was picked (it replaces any tab) or cleared. */
  onChange: (date: LocalDate | null) => void;
}

/**
 * The card's date (WL 7.7.3.4): picking one shows which tab File will put the card in.
 * Dropping the card on a folder files it straight away instead (D-078, D-158).
 */
export function DatePicker({ kind, date, tabId, preview, today, onChange }: DatePickerProps) {
  const hint = useId();
  let message: string;
  if (date !== null) message = `${formatShortDate(date)} → files in ${preview?.label ?? ''}`;
  else if (tabId !== null) message = `Filed in ${preview?.label ?? tabId}`;
  else if (kind === 'oneTime') message = 'Pick a date, or drag the card to a folder.';
  else message = `Goes in ${preview?.label ?? 'Someday'} unless you pick a date or a tab.`;

  return (
    <div className={styles.panel} data-picker="date">
      <div className={styles.row}>
        <label className={styles.field}>
          <span className={styles.label}>Date</span>
          <input
            type="date"
            className={styles.input}
            value={date ?? ''}
            min={today}
            aria-describedby={hint}
            onChange={(event) => {
              const value = event.target.value;
              onChange(isLocalDate(value) ? value : null);
            }}
          />
        </label>
        {date !== null && (
          <Button
            size="small"
            variant="quiet"
            onClick={() => {
              onChange(null);
            }}
          >
            Clear date
          </Button>
        )}
      </div>
      <p id={hint} className={styles.hint} aria-live="polite">
        {message}
      </p>
    </div>
  );
}
