import type { Ref } from 'react';
import type { Card } from '@domain/model';
import { useAppStore } from '@state/index';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { MotionCard } from '@ui/motion/MotionCard';
import styles from './Today.module.css';

/** How many mini cards show in the pile; the count says how many there are. */
const SHOWN = 6;

/**
 * Today's completed cards, miniaturized in a pile at the bottom left (WL 8.5), newest on
 * top; or the cards skipped or moved off the table, in a gray pile at the bottom right
 * (D-100). Each mini card shares its layout id with the card on the table, so a card
 * shrinks into its pile. With `onOpen`, the pile is a button that opens the Finished
 * today sheet.
 */
export function CompletedPile({
  cards,
  label = 'Done today',
  inline = false,
  layoutPrefix = 'today',
  variant = 'done',
  onOpen,
  buttonRef,
}: {
  cards: readonly Card[];
  label?: string;
  /** In the flow of the page (a day in catch-up) rather than fixed at the bottom left. */
  inline?: boolean;
  /** Shared with the cards' layout ids, so a completed card shrinks into the pile. */
  layoutPrefix?: string;
  /** "skipped": the gray pile at the bottom right. */
  variant?: 'done' | 'skipped';
  /** Makes the pile a button. */
  onOpen?: (() => void) | undefined;
  /** The pile's button, to give focus back to when the sheet closes. */
  buttonRef?: Ref<HTMLButtonElement> | undefined;
}) {
  // Moves up out of the way while a toast (e.g. Undo) is showing at the bottom.
  const raised = useAppStore((s) => s.toast !== null) && !inline;
  if (cards.length === 0) return null;
  const shown = cards.slice(-SHOWN);
  const count = `${String(cards.length)} ${variant === 'done' ? 'done' : 'skipped'}`;
  const content = (
    <>
      <ol className={styles.pileStack}>
        {shown.map((card, index) => (
          <li
            key={card.id}
            className={styles.pileItem}
            style={{ ['--pile-index' as string]: String(index) }}
          >
            <MotionCard layoutId={`${layoutPrefix}-${card.id}`}>
              <MiniCard categoryId={card.categoryId} title={card.title} width={64} />
            </MotionCard>
          </li>
        ))}
      </ol>
      <span className={styles.pileCount}>{count}</span>
    </>
  );
  return (
    <section
      className={styles.pile}
      aria-label={label}
      data-raised={raised || undefined}
      data-inline={inline || undefined}
      data-variant={variant}
    >
      {onOpen ? (
        <button
          ref={buttonRef}
          type="button"
          className={styles.pileButton}
          aria-haspopup="dialog"
          aria-label={`${count}: show what’s finished today`}
          onClick={onOpen}
        >
          {content}
        </button>
      ) : (
        content
      )}
    </section>
  );
}
