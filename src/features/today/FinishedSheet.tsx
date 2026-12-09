import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useDialogFocus } from '@ui/focus/useDialogFocus';
import { useEffect, useId, useRef } from 'react';
import type { Card } from '@domain/model';
import { Button } from '@ui/Button/Button';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { transitionFor } from '@ui/motion/presets';
import styles from './Today.module.css';

export interface FinishedSheetProps {
  open: boolean;
  /** The pile that was tapped: its section is scrolled into view. */
  section: 'done' | 'skipped';
  /** Completed today, oldest first (the pile's order). */
  done: readonly Card[];
  /** Skipped or moved off the table today, oldest first. */
  skipped: readonly Card[];
  /** The cards that can be put back (a table saved before D-100 has some that can't). */
  canPutBack: ReadonlySet<string>;
  onPutBack: (card: Card) => void;
  onClose: () => void;
  /**
   * The folder a card goes back to when it wasn't on Today (it was completed from the card
   * box, part 6.4), e.g. "Someday"; undefined for a card that goes back on Today.
   */
  backTo?: (card: Card) => string | undefined;
}

/**
 * The Finished today sheet (D-100), opened by tapping a pile: today's completed and
 * skipped cards, newest first, each with Put back on Today, for a card finished by
 * mistake after its Undo toast has gone.
 */
export function FinishedSheet(props: FinishedSheetProps) {
  const reduced = useReducedMotion() ?? false;
  return (
    <AnimatePresence>
      {props.open && (
        <>
          <motion.div
            key="backdrop"
            className={styles.menuBackdrop}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={transitionFor('fast', 'standard', reduced)}
            onClick={props.onClose}
            aria-hidden="true"
          />
          <motion.div
            key="sheet"
            className={styles.sheet}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={transitionFor('base', 'standard', reduced)}
          >
            <SheetBody {...props} />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function SheetBody({
  section,
  done,
  skipped,
  canPutBack,
  onPutBack,
  onClose,
  backTo,
}: FinishedSheetProps) {
  const headingId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const skippedSection = useRef<HTMLElement>(null);

  useDialogFocus(dialog);
  useEffect(() => {
    const element = skippedSection.current;
    // jsdom has no scrollIntoView.
    if (section === 'skipped' && element && 'scrollIntoView' in element) {
      element.scrollIntoView({ block: 'nearest' });
    }
  }, [section]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const list = (cards: readonly Card[], none: string) =>
    cards.length === 0 ? (
      <p className={styles.sheetNone}>{none}</p>
    ) : (
      <ul className={styles.sheetList}>
        {[...cards].reverse().map((card) => {
          const folder = backTo?.(card);
          const where = folder === undefined ? 'on Today' : `in ${folder}`;
          return (
            <li key={card.id} className={styles.sheetItem}>
              <MiniCard
                categoryId={card.categoryId}
                tabId={card.tabId}
                color={card.color}
                title={card.title}
                width={96}
              />
              {canPutBack.has(card.id) && (
                <Button
                  size="small"
                  aria-label={`Put “${card.title}” back ${where}`}
                  onClick={() => {
                    onPutBack(card);
                  }}
                >
                  Put back {where}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    );

  return (
    <div
      ref={dialog}
      className={styles.sheetBody}
      role="dialog"
      aria-modal="true"
      aria-labelledby={headingId}
      tabIndex={-1}
    >
      <div className={styles.sheetHeader}>
        <h2 id={headingId} className={styles.sheetTitle}>
          Finished today
        </h2>
        <Button variant="quiet" size="small" onClick={onClose}>
          Close
        </Button>
      </div>
      <div className={styles.sheetScroll}>
        <section className={styles.sheetSection} aria-label="Done">
          <h3>Done</h3>
          {list(done, 'Nothing done yet today.')}
        </section>
        <section ref={skippedSection} className={styles.sheetSection} aria-label="Skipped">
          <h3>Skipped</h3>
          {list(skipped, 'Nothing skipped today.')}
        </section>
      </div>
    </div>
  );
}
