import { useRef, useState } from 'react';
import type { ImportError, ParseResult } from '@data/backup';
import { useAppStore } from '@state/index';
import { Button } from '@ui/Button/Button';
import { Sheet } from '@ui/Sheet/Sheet';
import { describeCounts, formatDay, importErrorText } from './backupWording';
import { downloadFile } from './downloadFile';
import styles from './Settings.module.css';

interface Picked {
  text: string;
  read: Extract<ParseResult, { ok: true }>;
}

/**
 * Backup (part 7.3c; D-067, D-156): export everything to a file, or import a backup in place
 * of everything, after one sheet that says what will be replaced and offers an export first.
 */
export function BackupSection() {
  const lastExported = useAppStore((s) => s.lastExported);
  const cards = useAppStore((s) => s.cards);
  const routines = useAppStore((s) => s.routines);
  const categories = useAppStore((s) => s.categories);
  const exportData = useAppStore((s) => s.exportData);
  const readBackup = useAppStore((s) => s.readBackup);
  const importData = useAppStore((s) => s.importData);
  const undoImport = useAppStore((s) => s.undoImport);
  const showToast = useAppStore((s) => s.showToast);
  const storage = useAppStore((s) => s.storage);
  const keepStorage = useAppStore((s) => s.keepStorage);
  /** "Keep my cards" was tapped and the browser still said no. */
  const [refusedKeep, setRefusedKeep] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [refused, setRefused] = useState<ImportError | null>(null);
  /** Exported from the import sheet, so its button can say so. */
  const [exportedFirst, setExportedFirst] = useState(false);
  const [busy, setBusy] = useState(false);

  const exportNow = async () => {
    const file = await exportData();
    downloadFile(file.fileName, file.json, 'application/json');
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const read = readBackup(text);
    setExportedFirst(false);
    if (read.ok) setPicked({ text, read });
    else setRefused(read.error);
  };

  const replace = async () => {
    if (!picked) return;
    setBusy(true);
    const outcome = await importData(picked.text);
    setBusy(false);
    setPicked(null);
    if (!outcome.ok) {
      setRefused(outcome.error);
      return;
    }
    const from = outcome.exportedAt ? ` from the ${formatDay(outcome.exportedAt)} backup` : '';
    showToast({
      message: `Imported ${String(outcome.cards)} ${outcome.cards === 1 ? 'card' : 'cards'}${from}.`,
      actionLabel: 'Undo',
      onAction: () => void undoImport(outcome.snapshot),
    });
  };

  const data = picked?.read.data;
  return (
    <section className={styles.section} aria-labelledby="settings-backup">
      <h2 id="settings-backup" className={styles.heading}>
        Backup
      </h2>
      <div className={styles.group}>
        {storage !== null && (
          <div className={styles.field}>
            {storage === 'kept' && (
              <p className={styles.hint} role="status">
                ✓ Your cards are kept on this device for good. Only clearing this site’s data or
                uninstalling the app removes them.
              </p>
            )}
            {storage === 'notKept' && (
              <>
                <p className={styles.warning} role="status">
                  Your browser may clear your cards if this device runs low on space.
                </p>
                <div className={styles.sheetActions}>
                  <Button
                    variant="primary"
                    onClick={() =>
                      void keepStorage().then((result) => {
                        setRefusedKeep(result !== 'kept');
                      })
                    }
                  >
                    Keep my cards
                  </Button>
                </div>
                {refusedKeep && (
                  <span className={styles.hint}>
                    The browser said no. Adding the app to your home screen usually helps. Until
                    then, export your data often.
                  </span>
                )}
              </>
            )}
            {storage === 'unsupported' && (
              <p className={styles.warning} role="status">
                This browser can’t promise to keep your cards. Export your data often.
              </p>
            )}
          </div>
        )}
        <div className={styles.field}>
          <div className={styles.sheetActions}>
            <Button onClick={() => void exportNow()}>Export my data</Button>
            <Button
              onClick={() => {
                fileInput.current?.click();
              }}
            >
              Import a backup…
            </Button>
          </div>
          <span className={styles.hint}>
            {lastExported ? `Last exported ${formatDay(lastExported)}.` : 'Not exported yet.'} An
            export is one file with all your cards, routines and settings. Importing one replaces
            everything here.
          </span>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className={styles.hiddenInput}
            aria-label="Backup file"
            tabIndex={-1}
            onChange={(event) => {
              const input = event.target;
              void pick(input.files?.[0]).finally(() => {
                input.value = '';
              });
            }}
          />
        </div>
      </div>

      {picked && data && (
        <Sheet
          title="Import this backup?"
          onClose={() => {
            setPicked(null);
          }}
        >
          <p>
            {picked.read.exportedAt
              ? `Backup from ${formatDay(picked.read.exportedAt)}: `
              : 'Backup: '}
            {describeCounts({
              cards: data.cards.length,
              routines: data.routines.length,
              types: data.categories.filter((c) => !c.builtIn).length,
            })}
            .
          </p>
          <p className={styles.warning}>
            Importing replaces everything you have now:{' '}
            {describeCounts({
              cards: cards.length,
              routines: routines.length,
              types: categories.filter((c) => !c.builtIn).length,
            })}
            , and all your settings.
          </p>
          <div className={styles.sheetActions}>
            <Button
              disabled={exportedFirst}
              onClick={() =>
                void exportNow().then(() => {
                  setExportedFirst(true);
                })
              }
            >
              {exportedFirst ? 'Exported ✓' : 'Export my data first'}
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => void replace()}>
              Replace my data
            </Button>
            <Button
              variant="quiet"
              onClick={() => {
                setPicked(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </Sheet>
      )}

      {refused && (
        <Sheet
          title="Can’t import this file"
          text={importErrorText(refused)}
          onClose={() => {
            setRefused(null);
          }}
        >
          <div className={styles.sheetActions}>
            <Button
              variant="primary"
              onClick={() => {
                setRefused(null);
              }}
            >
              OK
            </Button>
          </div>
        </Sheet>
      )}
    </section>
  );
}
