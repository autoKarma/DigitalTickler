import { useId, useState } from 'react';
import type { ModeId } from '@domain/model';
import { MODE_OPTIONS } from './modeOptions';
import { Button } from '@ui/Button/Button';
import styles from './FirstRunPage.module.css';

export interface FirstRunPageProps {
  onChoose: (mode: ModeId) => Promise<void>;
}

/** Shown once, on the first start: choose how the card box is organized (WL 4). */
export function FirstRunPage({ onChoose }: FirstRunPageProps) {
  const [mode, setMode] = useState<ModeId>('daysSeasons');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = useId();

  const start = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await onChoose(mode);
    } catch {
      setFailed(true);
      setSaving(false);
    }
  };

  return (
    <main className={styles.page}>
      <h1>Welcome to Digital Tickler</h1>
      <p className={styles.lede}>
        Choose how your card box is organized. You can switch to another layout later.
      </p>
      <fieldset className={styles.options}>
        <legend className={styles.legend}>Card box layout</legend>
        {MODE_OPTIONS.map((option) => (
          <label
            key={option.id}
            htmlFor={`${name}-${option.id}`}
            className={styles.option}
            data-disabled={option.available ? undefined : true}
          >
            <input
              id={`${name}-${option.id}`}
              type="radio"
              name={name}
              value={option.id}
              checked={mode === option.id}
              disabled={!option.available}
              onChange={() => {
                setMode(option.id);
              }}
            />
            <span className={styles.name}>
              {option.name}
              {!option.available && <span className={styles.soon}>Coming soon</span>}
            </span>
            <span className={styles.description}>{option.description}</span>
          </label>
        ))}
      </fieldset>
      {failed && (
        <p role="alert" className={styles.error}>
          Your choice couldn’t be saved. Please try again.
        </p>
      )}
      <Button variant="primary" onClick={() => void start()} disabled={saving}>
        Start
      </Button>
    </main>
  );
}
