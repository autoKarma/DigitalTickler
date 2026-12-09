import { useState } from 'react';
import {
  CARDS_PER_VIEW_MAX,
  CARDS_PER_VIEW_MIN,
  DAY_PARTS,
  ROUTINE_TEXT_SIZES,
  defaultDayPartNames,
  type DayPart,
  type RoutineTextSize,
} from '@domain/model';
import { useAppStore } from '@state/index';
import { Stepper } from '@ui/Stepper/Stepper';
import { TEXT_SIZE_LABELS } from './wording';
import styles from './Settings.module.css';

/**
 * Today: cards on one screen (WL 8.1), the gaps (D-081), routine text size (D-108), and
 * the three areas: their names and the choice rows (D-186).
 */
export function TodaySettingsSection() {
  const cardsPerView = useAppStore((s) => s.settings.cardsPerView);
  const autoCondense = useAppStore((s) => s.settings.autoCondense);
  const routineTextSize = useAppStore((s) => s.settings.routineTextSize);
  const dayPartChoices = useAppStore((s) => s.settings.dayPartChoices);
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
            Same as card text follows the text size under Cards. Bigger text fits fewer items, so
            long routines take two or three card slots sooner.
          </span>
        </div>
      </div>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={dayPartChoices}
          onChange={(event) => void updateSettings({ dayPartChoices: event.target.checked })}
        />
        <span>
          Time of day in the menu and editor
          <span className={styles.hint}>
            Choose Morning, Afternoon or Evening without dragging: in the folder menu, the card
            editor and a routine. Dragging on Today always works.
          </span>
        </span>
      </label>
      <AreaNames />
    </section>
  );
}

/** The three areas' names (D-182, D-186). A name left empty goes back to the default. */
function AreaNames() {
  const names = useAppStore((s) => s.settings.dayPartNames);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [typing, setTyping] = useState<Partial<Record<DayPart, string>>>({});
  const save = (part: DayPart, text: string) => {
    const name = text.trim() === '' ? defaultDayPartNames()[part] : text.trim();
    if (name !== names[part]) void updateSettings({ dayPartNames: { ...names, [part]: name } });
  };
  return (
    <fieldset className={styles.names}>
      <legend className={styles.label}>Names of the areas</legend>
      {DAY_PARTS.map((part) => (
        <input
          key={part}
          className={styles.input}
          aria-label={`Name of the ${defaultDayPartNames()[part].toLowerCase()} area`}
          maxLength={20}
          value={typing[part] ?? names[part]}
          onChange={(event) => {
            const text = event.target.value;
            setTyping((t) => ({ ...t, [part]: text }));
            if (text.trim() !== '') save(part, text);
          }}
          onBlur={() => {
            const text = typing[part];
            if (text !== undefined) save(part, text);
            setTyping((t) => Object.fromEntries(Object.entries(t).filter(([key]) => key !== part)));
          }}
        />
      ))}
      <span className={styles.hint}>Shown on Today, above each area’s first card.</span>
    </fieldset>
  );
}
