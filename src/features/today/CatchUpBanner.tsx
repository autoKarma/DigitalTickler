import { useMemo } from 'react';
import { hrefFor } from '@app/router';
import { pendingCatchUp, useAppStore } from '@state/index';
import { Button } from '@ui/Button/Button';
import styles from './Today.module.css';

/**
 * A slim banner on Today when past days of the last week aren't marked (WL 8.8; D-084).
 * "Catch up" opens the catch-up screen; "Leave blank" leaves them blank for good (with
 * Undo). Today is never blocked.
 */
export function CatchUpBanner() {
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const pastRecords = useAppStore((s) => s.pastRecords);
  const today = useAppStore((s) => s.today);
  const catchUpFrom = useAppStore((s) => s.catchUpFrom);
  const finishCatchUp = useAppStore((s) => s.finishCatchUp);
  const undoFinishCatchUp = useAppStore((s) => s.undoFinishCatchUp);
  const showToast = useAppStore((s) => s.showToast);
  const count = useMemo(
    () =>
      new Set(
        pendingCatchUp({ cards, categories, pastRecords, today, catchUpFrom }).map(
          (item) => item.cardId,
        ),
      ).size,
    [cards, categories, pastRecords, today, catchUpFrom],
  );
  if (count === 0) return null;

  const leaveBlank = async () => {
    const previous = await finishCatchUp();
    showToast({
      message: 'Past days left blank',
      actionLabel: 'Undo',
      onAction: () => void undoFinishCatchUp(previous),
    });
  };

  return (
    <section className={styles.banner} aria-label="Catch up">
      <p className={styles.bannerText}>
        {count === 1 ? '1 card' : `${String(count)} cards`} from past days{' '}
        {count === 1 ? 'isn’t' : 'aren’t'} marked.
      </p>
      <div className={styles.bannerActions}>
        <Button size="small" variant="quiet" onClick={() => void leaveBlank()}>
          Leave blank
        </Button>
        <a className={styles.bannerLink} href={hrefFor('catch-up')}>
          Catch up
        </a>
      </div>
    </section>
  );
}
