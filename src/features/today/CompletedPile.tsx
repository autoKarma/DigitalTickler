import type { Card } from '@domain/model';
import { useAppStore } from '@state/index';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { MotionCard } from '@ui/motion/MotionCard';
import styles from './Today.module.css';

/** How many mini cards show in the pile; the count says how many there are. */
const SHOWN = 6;

/**
 * Today's completed cards, miniaturized in a pile at the bottom left (WL 8.5), newest on
 * top. Each mini card shares its layout id with the card on the table, so a completed
 * card shrinks into the pile.
 */
export function CompletedPile({
  cards,
  label = 'Done today',
  inline = false,
  layoutPrefix = 'today',
}: {
  cards: readonly Card[];
  label?: string;
  /** In the flow of the page (a day in catch-up) rather than fixed at the bottom left. */
  inline?: boolean;
  /** Shared with the cards' layout ids, so a completed card shrinks into the pile. */
  layoutPrefix?: string;
}) {
  // Moves up out of the way while a toast (e.g. Undo) is showing at the bottom.
  const raised = useAppStore((s) => s.toast !== null) && !inline;
  if (cards.length === 0) return null;
  const shown = cards.slice(-SHOWN);
  return (
    <section
      className={styles.pile}
      aria-label={label}
      data-raised={raised || undefined}
      data-inline={inline || undefined}
    >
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
      <p className={styles.pileCount}>{cards.length} done</p>
    </section>
  );
}
