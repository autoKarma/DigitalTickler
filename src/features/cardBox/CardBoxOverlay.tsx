import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useDialogFocus } from '@ui/focus/useDialogFocus';
import { useEffect, useId, useRef } from 'react';
import { transitionFor } from '@ui/motion/presets';
import { CardBoxPicker } from './CardBoxPicker';
import styles from './CardBox.module.css';

export interface CardBoxOverlayProps {
  open: boolean;
  onClose: () => void;
}

/** Room around the box: the overlay's and the panel's padding, both sides. */
const MARGIN = 2 * 16 + 2 * 12;

/**
 * The card box blown up front and center (part 6.4), opened by tapping the little box at the
 * top left. It grows out of that corner. Tap a tab to open its folder; tap outside, ✕ or
 * Escape to close.
 */
export function CardBoxOverlay({ open, onClose }: CardBoxOverlayProps) {
  const reduced = useReducedMotion() ?? false;
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="backdrop"
            className={styles.backdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transitionFor('fast', 'standard', reduced)}
            onClick={onClose}
            aria-hidden="true"
          />
          <div key="overlay" className={styles.overlay}>
            <motion.div
              className={styles.panel}
              initial={{ scale: 0.2, x: '-35vw', y: '-30vh' }}
              animate={{ scale: 1, x: 0, y: 0 }}
              exit={{ scale: 0.2, x: '-35vw', y: '-30vh' }}
              transition={transitionFor('base', 'standard', reduced)}
            >
              <Panel onClose={onClose} />
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}

function Panel({ onClose }: { onClose: () => void }) {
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
  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      tabIndex={-1}
      className={styles.dialog}
    >
      <div className={styles.panelHeader}>
        <h2 id={headingId} className={styles.panelTitle}>
          Card box
        </h2>
        <button type="button" className={styles.close} aria-label="Close" onClick={onClose}>
          ✕
        </button>
      </div>
      <p className={styles.hint}>Tap a tab to open it.</p>
      <CardBoxPicker margin={MARGIN} onOpen={onClose} />
    </div>
  );
}
