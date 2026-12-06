import { useMemo } from 'react';
import { hrefFor, hrefForCard } from '@app/router';
import { currentReviewDate } from '@domain/advance';
import { addDays, tabLayout } from '@domain/tabs';
import { formatLongDate } from '@features/today/formatDate';
import { currentReview, useAppStore } from '@state/index';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { Page } from '@ui/Page/Page';
import styles from './Review.module.css';

const MINI_WIDTH = 120;

/**
 * The weekly review (WL 8.9; part 9.1, D-167): the folders up for review this week, each a
 * section of its cards, alternating lighter and darker. Moving cards, collapsing sections
 * and finishing the review come in part 9.2.
 */
export default function ReviewPage() {
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const today = useAppStore((s) => s.today);
  const settings = useAppStore((s) => s.settings);
  const reviewDoneOn = useAppStore((s) => s.reviewDoneOn);
  const review = useMemo(
    () => currentReview({ cards, categories, today, settings, reviewDoneOn }),
    [cards, categories, today, settings, reviewDoneOn],
  );
  const labels = useMemo(() => {
    const map = new Map<string, string>();
    for (const tab of tabLayout(today, settings).tabs) map.set(tab.id, tab.label);
    return map;
  }, [today, settings]);
  const back = { href: hrefFor('today'), label: 'Today' };

  if (review === null) {
    const next = addDays(currentReviewDate(today, settings), 7);
    return (
      <Page title="Weekly review" back={back}>
        <p className={styles.intro}>
          There’s nothing to review right now. The next review is on {formatLongDate(next)}.
        </p>
      </Page>
    );
  }

  return (
    <Page title="Weekly review" subtitle={formatLongDate(review.reviewDate)} back={back}>
      <p className={styles.intro}>
        Look over the cards in these folders and see if any belong somewhere else.
      </p>
      <div className={styles.sections}>
        {review.sections.map((section, index) => {
          const label = labels.get(section.tabId) ?? section.tabId;
          const headingId = `review-${section.tabId}`;
          return (
            <section
              key={section.tabId}
              className={styles.section}
              data-shade={index % 2 === 0 ? 'light' : 'dark'}
              aria-labelledby={headingId}
            >
              <div className={styles.sectionHead}>
                <h2 id={headingId} className={styles.sectionTitle}>
                  {label}
                </h2>
                <span className={styles.count}>
                  {section.cards.length === 1 ? '1 card' : `${String(section.cards.length)} cards`}
                </span>
                {section.skipIfKept && (
                  <span className={styles.hint}>Cards left here get a skip.</span>
                )}
              </div>
              <ul className={styles.cards}>
                {section.cards.map((card) => (
                  <li key={card.id}>
                    <MiniCard
                      categoryId={card.categoryId}
                      color={card.color}
                      title={card.title}
                      width={MINI_WIDTH}
                      onSelect={() => {
                        window.location.hash = hrefForCard(card.id);
                      }}
                    />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </Page>
  );
}
