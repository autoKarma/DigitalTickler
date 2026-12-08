import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useDialogFocus } from '@ui/focus/useDialogFocus';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { subtaskMenuTabs, type FileTarget } from '@domain/advance';
import { tabLayout } from '@domain/tabs';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { FolderMenu } from '@features/today/FolderMenu';
import { useAppStore, type Celebration, type ProjectChange } from '@state/index';
import { Button } from '@ui/Button/Button';
import { Confetti } from '@ui/Confetti/Confetti';
import { transitionFor } from '@ui/motion/presets';
import { useTheme } from '@ui/theme/useTheme';
import styles from './ProjectCelebration.module.css';

/** How long the congratulations stay before the question (a tap skips ahead). */
export const PARTY_MS = 2200;

type Phase = 'party' | 'ask' | 'pick';

/**
 * A project is finished (WL 8.6, part 6.5, D-128): confetti and a congratulations that
 * briefly cover the screen, then the question: archive it, or reschedule it to do it again
 * (its subtasks start over, unticked). Closing the question archives it.
 */
export function ProjectCelebration() {
  const celebration = useAppStore((s) => s.celebration);
  return (
    <AnimatePresence>
      {celebration && <Party key={celebration.projectId} celebration={celebration} />}
    </AnimatePresence>
  );
}

function Party({ celebration }: { celebration: Celebration }) {
  const reduced = useReducedMotion() ?? false;
  const theme = useTheme();
  const settings = useAppStore((s) => s.settings);
  const cards = useAppStore((s) => s.cards);
  const today = useAppStore((s) => s.today);
  const archiveFinished = useAppStore((s) => s.archiveFinished);
  const redoFinished = useAppStore((s) => s.redoFinished);
  const undoProjectChange = useAppStore((s) => s.undoProjectChange);
  const showToast = useAppStore((s) => s.showToast);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const [phase, setPhase] = useState<Phase>('party');
  const busy = useRef(false);
  const headingId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const project = cards.find((c) => c.id === celebration.projectId) ?? null;
  const title = celebration.title;
  const colors = useMemo(
    () => Object.values(theme.categories).map((swatch) => swatch.metric),
    [theme.categories],
  );

  // The congratulations, then the question.
  useEffect(() => {
    dismissToast();
    if (phase !== 'party') return undefined;
    const timer = window.setTimeout(() => {
      setPhase('ask');
    }, PARTY_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [phase, dismissToast]);

  const done = useCallback(
    async (action: () => Promise<ProjectChange | null>, message: string) => {
      if (busy.current) return;
      busy.current = true;
      const change = await action();
      if (change) {
        showToast({
          message,
          actionLabel: 'Undo',
          onAction: () => void undoProjectChange(change),
        });
      }
    },
    [showToast, undoProjectChange],
  );

  const archive = useCallback(() => {
    void done(archiveFinished, `Archived “${title}”`);
  }, [done, archiveFinished, title]);

  const redo = (target: FileTarget) => {
    const where =
      'date' in target
        ? formatShortDate(target.date)
        : (tabLayout(today, settings).tabs.find((t) => t.id === target.tabId)?.label ??
          target.tabId);
    void done(() => redoFinished(target), `“${title}” is in ${where}, to do again`);
  };

  useDialogFocus(dialog, phase === 'ask');
  useEffect(() => {
    if (phase !== 'ask') return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') archive();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [phase, archive]);

  return (
    <>
      {phase !== 'pick' && (
        <motion.div
          className={styles.backdrop}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={transitionFor('fast', 'standard', reduced)}
          aria-hidden="true"
          onClick={() => {
            // A tap skips the congratulations; outside the question, it archives (D-128).
            if (phase === 'party') setPhase('ask');
            else archive();
          }}
        />
      )}
      {phase === 'party' && !reduced && <Confetti colors={colors} />}
      {phase === 'party' && (
        <div className={styles.center} role="status">
          <motion.button
            type="button"
            className={styles.cheer}
            onClick={() => {
              setPhase('ask');
            }}
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 300, damping: 18 }}
          >
            <p className={styles.cheerTitle}>Congratulations!</p>
            <p className={styles.cheerText}>“{title}” is done.</p>
          </motion.button>
        </div>
      )}
      {phase === 'ask' && (
        <div className={styles.center}>
          <div
            ref={dialog}
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby={headingId}
            tabIndex={-1}
          >
            <h2 id={headingId} className={styles.dialogTitle}>
              “{title}” is done
            </h2>
            <p className={styles.dialogText}>Archive it, or do it again?</p>
            <div className={styles.choices}>
              <Button variant="primary" onClick={archive}>
                Archive
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setPhase('pick');
                }}
              >
                Do it again…
              </Button>
            </div>
            <p className={styles.dialogHint}>
              Doing it again unticks its subtasks and puts it where you pick.
            </p>
          </div>
        </div>
      )}
      <FolderMenu
        card={phase === 'pick' ? project : null}
        kind="project"
        tabs={phase === 'pick' ? subtaskMenuTabs(today, settings) : []}
        mode="tap"
        today={today}
        fromBox
        title={`Do “${title}” again in…`}
        onFile={redo}
        onClose={() => {
          setPhase('ask');
        }}
      />
    </>
  );
}
