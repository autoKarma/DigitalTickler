import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useEffect, useId, useRef } from 'react';
import { hrefForCardAsProject, hrefForSteps } from '@app/router';
import type { Card } from '@domain/model';
import { Button } from '@ui/Button/Button';
import { transitionFor } from '@ui/motion/presets';
import styles from './HardToStart.module.css';

/**
 * The "hard to start" question (WL 8.10; part 9.3, D-170), after a card's third skip since
 * it was last done or asked about: no, just skip; make it a project (its editor opens as a
 * project); or make it a series of tasks (type the steps). Escape or the backdrop is "no".
 */
export function HardToStartDialog({ card, onClose }: { card: Card | null; onClose: () => void }) {
  return (
    <AnimatePresence>
      {card && <Overlay key={card.id} card={card} onClose={onClose} />}
    </AnimatePresence>
  );
}

/** One keyed child under AnimatePresence, like the project celebration (D-128). */
function Overlay({ card, onClose }: { card: Card; onClose: () => void }) {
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
          <Question card={card} onClose={onClose} />
        </motion.div>
      </div>
    </>
  );
}

function Question({ card, onClose }: { card: Card; onClose: () => void }) {
  const headingId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    dialog.current?.focus();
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
    </div>
  );
}
