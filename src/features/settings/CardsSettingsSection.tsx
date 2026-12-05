import { useId, useState, type CSSProperties } from 'react';
import { FONT_SCALE_MAX, FONT_SCALE_MIN } from '@domain/model';
import { useAppStore } from '@state/index';
import { IndexCard } from '@ui/IndexCard/IndexCard';
import { TEXT_SIZE_LABELS } from './wording';
import styles from './Settings.module.css';

const percent = (scale: number) => `${String(Math.round(scale * 100))}%`;

/**
 * Cards: text size with a sample card that follows the slider (WL 8.2; D-146), and the
 * handwritten font (D-034).
 */
export function CardsSettingsSection() {
  const sliderId = useId();
  const fontScale = useAppStore((s) => s.settings.fontScale);
  const handwriting = useAppStore((s) => s.settings.handwriting);
  const routineTextSize = useAppStore((s) => s.settings.routineTextSize);
  /** The slider was moved on this visit: tell the user if routines keep their own size. */
  const [moved, setMoved] = useState(false);
  const updateSettings = useAppStore((s) => s.updateSettings);
  // The sample sets the scale itself, so it follows the slider even before the theme does.
  const sampleStyle = { '--card-text-scale': String(fontScale) } as CSSProperties;
  return (
    <section className={styles.section} aria-labelledby="settings-cards">
      <h2 id="settings-cards" className={styles.heading}>
        Cards
      </h2>
      <div className={styles.group}>
        <div className={styles.field}>
          <div className={styles.sliderHead}>
            <label htmlFor={sliderId} className={styles.label}>
              Text size on cards
            </label>
            <output htmlFor={sliderId} className={styles.sliderValue}>
              {percent(fontScale)}
            </output>
          </div>
          <input
            id={sliderId}
            type="range"
            className={styles.slider}
            min={FONT_SCALE_MIN}
            max={FONT_SCALE_MAX}
            step={0.05}
            value={fontScale}
            aria-valuetext={percent(fontScale)}
            onChange={(event) => {
              setMoved(true);
              void updateSettings({ fontScale: Number(event.target.value) });
            }}
          />
          <span className={styles.hint}>
            The title and details on every card. Long titles show fewer words when the text is
            bigger.
          </span>
        </div>
        <div className={styles.sample} style={sampleStyle} aria-label="Sample card" role="figure">
          <IndexCard categoryId="oneTime" categoryLabel="Sample" title="Water the plants" noMetrics>
            Ferns on Monday, cactus every other week.
          </IndexCard>
        </div>
        {moved && routineTextSize !== 'asCards' && (
          <div className={styles.note} role="status">
            <span>
              Routine cards keep their own text size (
              {TEXT_SIZE_LABELS[routineTextSize].toLowerCase()}).
            </span>
            <button
              type="button"
              className={styles.noteButton}
              onClick={() => void updateSettings({ routineTextSize: 'asCards' })}
            >
              Use card text size for routines too
            </button>
          </div>
        )}
      </div>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          checked={handwriting}
          onChange={(event) => void updateSettings({ handwriting: event.target.checked })}
        />
        <span>
          Handwritten card text
          <span className={styles.hint}>Titles and details look written by hand.</span>
        </span>
      </label>
    </section>
  );
}
