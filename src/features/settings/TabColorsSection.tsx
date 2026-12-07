import { useState } from 'react';
import { TAB_COLOR_IDS, type TabColorId } from '@domain/model';
import { useAppStore } from '@state/index';
import { Button } from '@ui/Button/Button';
import { CardColorPicker } from '@ui/CardColorPicker/CardColorPicker';
import { Sheet } from '@ui/Sheet/Sheet';
import { useTheme } from '@ui/theme/useTheme';
import { defaultTabColors } from '@ui/tokens/palette';
import { TAB_COLOR_LABELS } from './wording';
import styles from './Settings.module.css';

/**
 * Tab colors (WL 5; part 7.3b): the day, future and archive dividers, from the card color
 * chips plus Default (D-152). A chip applies at once.
 */
export function TabColorsSection() {
  const theme = useTheme();
  const tabColors = useAppStore((s) => s.settings.tabColors);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const [open, setOpen] = useState<TabColorId | null>(null);
  // The Weekly tab exists only in the Daily / Weekly / Monthly mode (D-173).
  const broad = useAppStore((s) => s.settings.mode === 'broad');
  const ids = TAB_COLOR_IDS.filter((id) => id !== 'weekly' || broad);

  const setColor = (id: TabColorId, color: string | null) => {
    const rest = Object.fromEntries(Object.entries(tabColors).filter(([key]) => key !== id));
    void updateSettings({ tabColors: color === null ? rest : { ...rest, [id]: color } });
  };

  return (
    <section className={styles.section} aria-labelledby="settings-tabs">
      <h2 id="settings-tabs" className={styles.heading}>
        Tab colors
      </h2>
      <ul className={styles.rows} aria-labelledby="settings-tabs">
        {ids.map((id) => (
          <li key={id}>
            <button
              type="button"
              className={styles.row}
              onClick={() => {
                setOpen(id);
              }}
            >
              <span
                className={styles.chip}
                style={{ background: theme.tabs[id].paper }}
                aria-hidden="true"
              />
              <span className={styles.rowText}>
                <span className={styles.rowName}>{TAB_COLOR_LABELS[id]}</span>
                <span className={styles.hint}>{tabColors[id] ? 'Your color' : 'Default'}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open !== null && (
        <Sheet
          title={`${TAB_COLOR_LABELS[open]} tabs`}
          onClose={() => {
            setOpen(null);
          }}
        >
          <CardColorPicker
            legend="Tab color"
            hideLegend
            value={tabColors[open] ?? null}
            defaultLabel="Default"
            typeColor={defaultTabColors[open]}
            onChange={(color) => {
              setColor(open, color);
            }}
          />
          <div className={styles.sheetActions}>
            <Button
              variant="primary"
              onClick={() => {
                setOpen(null);
              }}
            >
              Done
            </Button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
