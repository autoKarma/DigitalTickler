import { LayoutGroup } from 'framer-motion';
import { useMemo, useRef, useState } from 'react';
import { hrefForCard } from '@app/router';
import type { FileTarget } from '@domain/advance';
import { kindOf, type Card } from '@domain/model';
import { findTab } from '@domain/tabs';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { todayView, useAppStore, type TableOutcome } from '@state/index';
import { Button } from '@ui/Button/Button';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { MotionCard } from '@ui/motion/MotionCard';
import { Page } from '@ui/Page/Page';
import { CompletedPile } from './CompletedPile';
import { formatLongDate } from './formatDate';
import { ReschedulePanel } from './ReschedulePanel';
import { TodayCard } from './TodayCard';
import { useTableFit } from './useTableFit';
import styles from './Today.module.css';

const edit = (card: Card) => {
  window.location.hash = hrefForCard(card.id);
};

/**
 * Today's cards, laid out like index cards on a table (WL 8.1, 8.4, 8.5). Tap the left
 * half of a card to complete it, the right half to skip it. Completed cards shrink into
 * the pile at the bottom left and leave a gap (unless the user turned that off); skipped
 * cards leave and the others move up.
 */
export default function TodayPage() {
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const cards = useAppStore((s) => s.cards);
  const todayRecords = useAppStore((s) => s.todayRecords);
  const table = useAppStore((s) => s.table);
  const today = useAppStore((s) => s.today);
  const completeOnTable = useAppStore((s) => s.completeOnTable);
  const skipOnTable = useAppStore((s) => s.skipOnTable);
  const rescheduleOnTable = useAppStore((s) => s.rescheduleOnTable);
  const undoOnTable = useAppStore((s) => s.undoOnTable);
  const condense = useAppStore((s) => s.condense);
  const showToast = useAppStore((s) => s.showToast);
  const dismissToast = useAppStore((s) => s.dismissToast);

  const view = useMemo(
    () => todayView(settings, categories, cards, todayRecords, table, today),
    [settings, categories, cards, todayRecords, table, today],
  );
  /** The one-time card being skipped: off the table while its new place is picked. */
  const [skipping, setSkipping] = useState<Card | null>(null);
  const busy = useRef(new Set<string>());
  const area = useRef<HTMLDivElement>(null);
  const fit = useTableFit(area, settings.cardsPerView);

  const slots = view.slots.filter((slot) => slot.card.id !== skipping?.id);
  const categoryName = (card: Card) => categories.find((c) => c.id === card.categoryId)?.name ?? '';

  /** Runs one tap at a time per card, then offers Undo. */
  const run = async (card: Card, action: () => Promise<TableOutcome | null>, message: string) => {
    if (busy.current.has(card.id)) return;
    busy.current.add(card.id);
    try {
      const outcome = await action();
      if (!outcome) return;
      showToast({
        message,
        actionLabel: 'Undo',
        onAction: () => void undoOnTable(outcome),
      });
    } finally {
      busy.current.delete(card.id);
    }
  };

  const complete = (card: Card) =>
    void run(card, () => completeOnTable(card.id), `Done: “${card.title}”`);

  const skip = (card: Card) => {
    if (kindOf(card.categoryId, categories) === 'oneTime') {
      dismissToast();
      setSkipping(card);
    } else void run(card, () => skipOnTable(card.id), `Skipped “${card.title}”`);
  };

  const reschedule = (card: Card, target: FileTarget) => {
    setSkipping(null);
    const where =
      'date' in target
        ? formatShortDate(target.date)
        : (findTab(target.tabId, settings)?.label ?? target.tabId);
    void run(card, () => rescheduleOnTable(card.id, target), `Skipped “${card.title}” → ${where}`);
  };

  return (
    <Page title="Today" subtitle={formatLongDate(today)}>
      <div className={styles.toolbar}>
        {view.hasGaps && (
          <Button size="small" onClick={() => void condense()}>
            Condense
          </Button>
        )}
      </div>
      <div ref={area} className={styles.table}>
        <LayoutGroup>
          {!slots.some((slot) => !slot.gap) && (
            <p className={styles.empty}>
              {view.pile.length > 0 ? 'All done for today.' : 'Nothing on today’s tab.'}
            </p>
          )}
          {slots.length > 0 && (
            <CardSlotGrid label="Today’s cards" fit={fit}>
              {slots.map(({ card, gap }) =>
                gap ? (
                  <CardSlot key={card.id} />
                ) : (
                  <CardSlot key={card.id}>
                    <MotionCard layoutId={`today-${card.id}`} className={styles.slotCard}>
                      <TodayCard
                        card={card}
                        kind={kindOf(card.categoryId, categories) ?? 'oneTime'}
                        categoryLabel={categoryName(card)}
                        onComplete={() => {
                          complete(card);
                        }}
                        onSkip={() => {
                          skip(card);
                        }}
                        onEdit={() => {
                          edit(card);
                        }}
                      />
                    </MotionCard>
                  </CardSlot>
                ),
              )}
            </CardSlotGrid>
          )}
          <CompletedPile cards={view.pile} />
        </LayoutGroup>
      </div>
      {skipping && (
        <ReschedulePanel
          card={skipping}
          today={today}
          settings={settings}
          onFile={(target) => {
            reschedule(skipping, target);
          }}
          onCancel={() => {
            setSkipping(null);
          }}
        />
      )}
    </Page>
  );
}
