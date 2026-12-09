import { hrefForCard } from '@app/router';
import { followUpChain, followUpOrigin } from '@domain/advance';
import type { Card } from '@domain/model';
import { useAppStore } from '@state/index';
import styles from './CardEditor.module.css';

const titleOf = (card: Card) => card.title.trim() || 'Untitled card';

/**
 * The follow-up chain the card belongs to, oldest first (D-191, D-194), above the editor:
 * each other card opens in the editor, this one is marked, done ones are ticked, and an
 * original that was deleted shows as gone. Nothing when the card is in no chain. Works for
 * a follow-up still being written (not yet among the stored cards).
 */
export function FollowUpChain({ card }: { card: Card }) {
  const cards = useAppStore((s) => s.cards);
  const all = [...cards.filter((c) => c.id !== card.id), card];
  const chain = followUpChain(card.id, all);
  const first = chain[0];
  const gone = first !== undefined && followUpOrigin(first, all) === 'missing';
  if (chain.length < 2 && !gone) return null;

  return (
    <nav className={styles.chain} aria-label="Follow-ups">
      <ol className={styles.chainList}>
        {gone && <li className={styles.chainGone}>A card since deleted</li>}
        {chain.map((c, i) => (
          <li key={c.id} className={styles.chainItem}>
            {(i > 0 || gone) && (
              <span className={styles.chainArrow} aria-hidden="true">
                ↳{' '}
              </span>
            )}
            {c.id === card.id ? (
              <span className={styles.chainThis} aria-current="page">
                {titleOf(c)} <span className={styles.chainNote}>(this card)</span>
              </span>
            ) : (
              <a href={hrefForCard(c.id)}>{titleOf(c)}</a>
            )}
            {c.status === 'done' && <span className={styles.chainNote}> ✓ done</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
