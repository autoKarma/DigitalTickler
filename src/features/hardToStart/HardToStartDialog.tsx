import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useDialogFocus } from '@ui/focus/useDialogFocus';
import { useEffect, useId, useRef } from 'react';
import { hrefForCardAsProject, hrefForSettingsSection, hrefForSteps } from '@app/router';
import type { Card } from '@domain/model';
import { Button } from '@ui/Button/Button';
import { transitionFor } from '@ui/motion/presets';
import styles from './HardToStart.module.css';

/**
 * The "hard to start" question (WL 8.10; part 9.3, D-170), after a card's third skip since
 * it was last done or asked about: no, just skip; make it a project (its editor opens as a
 * project); or make it a series of tasks (type the steps). Escape or the backdrop is "no".
 * Under the choices, "Asked after N skips · Change" opens its setting (part 9.4, D-171).
 */
interface Props {
  card: Card | null;
  /** The skips it asks after, from Settings (part 9.4, D-171). */
  afterSkips: number;
  onClose: () => void;
}

export function HardToStartDialog({ card, afterSkips, onClose }: Props) {
  return (
    <AnimatePresence>
      {card && <Overlay key={card.id} card={card} afterSkips={afterSkips} onClose={onClose} />}
    </AnimatePresence>
  );
}

/** One keyed child under AnimatePresence, like the project celebration (D-128). */
function Overlay({ card, afterSkips, onClose }: Props & { card: Card }) {
  const reduced = useReducedMotion() ?? false;
  return (
    <>
      <motion.div
        className={styles.backdrop}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={transitionFor('fast', 'standard', reduced)}
        onClick={onClose}
        aria-hidden="true"
      />
      <div className={styles.center}>
        <motion.div
          initial={{ opacity: 0, scale: reduced ? 1 : 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={transitionFor('base', 'enter', reduced)}
        >
          <Question card={card} afterSkips={afterSkips} onClose={onClose} />
        </motion.div>
      </div>
    </>
  );
}

function Question({ card, afterSkips, onClose }: Props & { card: Card }) {
  const headingId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  useDialogFocus(dialog);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const go = (href: string) => {
    onClose();
    window.location.hash = href;
  };

  return (
    <div
      ref={dialog}
      className={styles.dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      tabIndex={-1}
    >
      <p className={styles.cardTitle}>“{card.title}”</p>
      <h2 id={headingId} className={styles.title}>
        This task looks hard to start.
      </h2>
      <p className={styles.text}>Want to break it into smaller tasks?</p>
      <div className={styles.choices}>
        <Button
          variant="primary"
          onClick={() => {
            go(hrefForSteps(card.id));
          }}
        >
          Yes, make it a series of tasks
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            go(hrefForCardAsProject(card.id));
          }}
        >
          Yes, make it a project
        </Button>
        <Button variant="quiet" onClick={onClose}>
          No, just skip
        </Button>
      </div>
      <p className={styles.setting}>
        Asked after {afterSkips} {afterSkips === 1 ? 'skip' : 'skips'} ·{' '}
        <a
          href={hrefForSettingsSection('nudges')}
          aria-label="Change when this is asked"
          onClick={onClose}
        >
          Change
        </a>
      </p>
    </div>
  );
}
