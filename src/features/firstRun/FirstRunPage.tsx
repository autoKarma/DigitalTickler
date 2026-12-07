import { useId, useRef, useState } from 'react';
import type { ModeId } from '@domain/model';
import { MODE_OPTIONS } from './modeOptions';
import { Button } from '@ui/Button/Button';
import { MiniCardBox } from '@ui/MiniCardBox/MiniCardBox';
import styles from './FirstRunPage.module.css';

export interface FirstRunPageProps {
  onChoose: (mode: ModeId) => Promise<void>;
  /**
   * Restores a backup file's text in place of the empty box (D-177). Resolves to why it
   * couldn't, or null once it has. Without it, no restore is offered.
   */
  onRestore?: (text: string) => Promise<string | null>;
}

/**
 * Shown on the first start, or whenever the box is empty and new: choose how the card box
 * is organized (WL 4), or restore a backup (D-177).
 */
export function FirstRunPage({ onChoose, onRestore }: FirstRunPageProps) {
  const [mode, setMode] = useState<ModeId>('daysSeasons');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const name = useId();

  const restore = async (file: File | undefined) => {
    if (!file || !onRestore) return;
    setSaving(true);
    setRestoreError(null);
    const error = await onRestore(await file.text()).catch(
      () => 'The backup couldn’t be restored. Please try again.',
    );
    setRestoreError(error);
    setSaving(false);
  };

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
        Choose how your card box is organized. The layouts run from the simplest to the most
        detailed.
      </p>
      <fieldset className={styles.options}>
        <legend className={styles.legend}>Card box layout</legend>
        <p className={styles.hint}>You can always switch later.</p>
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
              <span className={styles.detail}>({option.detail})</span>
              {!option.available && <span className={styles.soon}>Coming soon</span>}
            </span>
            <span className={styles.description}>{option.description}</span>
            {/* Decorative: the name and description already say what it shows. */}
            <span className={styles.sample} aria-hidden="true" data-tabs={option.sampleTabs.length}>
              <MiniCardBox
                label="Sample box"
                sections={option.sampleTabs}
                width={96}
                tabPositions={Math.min(5, option.sampleTabs.length)}
              />
            </span>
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
      {onRestore && (
        <div className={styles.restore}>
          <p className={styles.hint}>Have a backup from before?</p>
          <Button
            disabled={saving}
            onClick={() => {
              fileInput.current?.click();
            }}
          >
            Restore from a backup…
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className={styles.hiddenInput}
            aria-label="Backup file"
            tabIndex={-1}
            onChange={(event) => {
              const input = event.target;
              void restore(input.files?.[0]).finally(() => {
                input.value = '';
              });
            }}
          />
          {restoreError !== null && (
            <p role="alert" className={styles.error}>
              {restoreError}
            </p>
          )}
        </div>
      )}
    </main>
  );
}
