import { useMemo } from 'react';
import { hrefFor } from '@app/router';
import { currentReview, showsReviewBanner, useAppStore } from '@state/index';
import { Button } from '@ui/Button/Button';
import styles from './Today.module.css';

/**
 * A slim banner on Today while a weekly review is on offer (WL 8.9; part 9.1, D-167). It
 * shows from the review day until the next one, unless the review is done. "Not now" hides
 * it until tomorrow (with Undo); "Review" opens the review. Today is never blocked.
 */
export function ReviewBanner() {
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const today = useAppStore((s) => s.today);
  const settings = useAppStore((s) => s.settings);
  const reviewDoneOn = useAppStore((s) => s.reviewDoneOn);
  const reviewSnoozedOn = useAppStore((s) => s.reviewSnoozedOn);
  const snoozeReview = useAppStore((s) => s.snoozeReview);
  const undoSnoozeReview = useAppStore((s) => s.undoSnoozeReview);
  const showToast = useAppStore((s) => s.showToast);
  const review = useMemo(
    () => currentReview({ cards, categories, today, settings, reviewDoneOn }),
    [cards, categories, today, settings, reviewDoneOn],
  );
  if (!showsReviewBanner(review, { today, reviewSnoozedOn }) || review === null) return null;

  const notNow = async () => {
    const previous = await snoozeReview();
    showToast({
      message: 'Weekly review put off until tomorrow',
      actionLabel: 'Undo',
      onAction: () => void undoSnoozeReview(previous),
    });
  };

  const count = review.cardCount;
  return (
    <section className={styles.banner} aria-label="Weekly review">
      <p className={styles.bannerText}>
        Weekly review: {count === 1 ? '1 card' : `${String(count)} cards`} to look over.
      </p>
      <div className={styles.bannerActions}>
        <Button size="small" variant="quiet" onClick={() => void notNow()}>
          Not now
        </Button>
        <a className={styles.bannerLink} href={hrefFor('review')}>
          Review
        </a>
      </div>
    </section>
  );
}
