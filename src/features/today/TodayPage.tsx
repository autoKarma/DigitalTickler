import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { LayoutGroup } from 'framer-motion';
import { useCallback, useMemo, useRef, useState } from 'react';
import { hrefForCard } from '@app/router';
import { menuTabs, type FileTarget } from '@domain/advance';
import { kindOf, type Card, type CardKind } from '@domain/model';
import { findTab } from '@domain/tabs';
import { centreUnderPointer, useCardSensors } from '@features/cardEditor/dragToTab';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { CardMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { todayView, useAppStore, type TableOutcome } from '@state/index';
import { Button } from '@ui/Button/Button';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { MotionCard } from '@ui/motion/MotionCard';
import { Page } from '@ui/Page/Page';
import { CatchUpBanner } from './CatchUpBanner';
import { CompletedPile } from './CompletedPile';
import { Draggable } from './Draggable';
import { useDragClickGuard } from './useDragClickGuard';
import { FinishedSheet } from './FinishedSheet';
import { FolderMenu } from './FolderMenu';
import { formatLongDate } from './formatDate';
import { TodayCard } from './TodayCard';
import { useTableFit } from './useTableFit';
import styles from './Today.module.css';

const edit = (card: Card) => {
  window.location.hash = hrefForCard(card.id);
};

interface Moving {
  card: Card;
  kind: CardKind;
  mode: 'drag' | 'tap';
}

/**
 * Today's cards, laid out like index cards on a table (WL 8.1, 8.4, 8.5). Tap the left
 * half of a card to complete it, the right half to skip it. Completed cards shrink into
 * the pile at the bottom left and leave a gap (unless the user turned that off); skipped
 * cards leave and the others move up. Holding a card picks it up, and the folders slide
 * out from the right to drop it on (D-083).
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
  const moveOnTable = useAppStore((s) => s.moveOnTable);
  const undoOnTable = useAppStore((s) => s.undoOnTable);
  const putBackOnTable = useAppStore((s) => s.putBackOnTable);
  const undoPutBack = useAppStore((s) => s.undoPutBack);
  const condense = useAppStore((s) => s.condense);
  const showToast = useAppStore((s) => s.showToast);
  const dismissToast = useAppStore((s) => s.dismissToast);

  const view = useMemo(
    () => todayView(settings, categories, cards, todayRecords, table, today),
    [settings, categories, cards, todayRecords, table, today],
  );
  /** The card being moved to a folder: carried (drag) or picked by tapping its Skip half. */
  const [moving, setMoving] = useState<Moving | null>(null);
  const busy = useRef(new Set<string>());
  const { justDragged, dragEnded } = useDragClickGuard();
  const area = useRef<HTMLDivElement>(null);
  const fit = useTableFit(area, settings.cardsPerView);
  const sensors = useCardSensors();
  /** The Finished today sheet, opened from one of the piles (D-100). */
  const [sheet, setSheet] = useState<'done' | 'skipped' | null>(null);
  const donePile = useRef<HTMLButtonElement>(null);
  const skippedPile = useRef<HTMLButtonElement>(null);

  // A card picked by tap is off the table while its folder is chosen; a carried card stays
  // (faded) in its slot until it is dropped.
  const slots = view.slots.filter(
    (slot) => !(moving?.mode === 'tap' && slot.card.id === moving.card.id),
  );
  const kindFor = (card: Card): CardKind => kindOf(card.categoryId, categories) ?? 'oneTime';
  const categoryName = (card: Card) => categories.find((c) => c.id === card.categoryId)?.name ?? '';
  const folders = useMemo(
    () => (moving ? menuTabs(moving.kind, today, settings) : []),
    [moving, today, settings],
  );

  /** Runs one action at a time per card, then offers Undo. */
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

  const complete = (card: Card) => {
    if (justDragged.current) return;
    void run(card, () => completeOnTable(card.id), `Done: “${card.title}”`);
  };

  const skip = (card: Card) => {
    if (justDragged.current) return;
    const kind = kindFor(card);
    if (kind === 'oneTime') {
      dismissToast();
      setMoving({ card, kind, mode: 'tap' });
    } else void run(card, () => skipOnTable(card.id), `Skipped “${card.title}”`);
  };

  const move = (card: Card, kind: CardKind, target: FileTarget) => {
    setMoving(null);
    const where =
      'date' in target
        ? formatShortDate(target.date)
        : (findTab(target.tabId, settings)?.label ?? target.tabId);
    const message =
      kind === 'daily'
        ? `Skipped “${card.title}”`
        : kind === 'idea' || kind === 'project'
          ? `Moved “${card.title}” → ${where}`
          : `Skipped “${card.title}” → ${where}`;
    void run(card, () => moveOnTable(card.id, target), message);
  };

  /** A double tap on a recurring card's Skip half: pick a folder or date for this time. */
  const skipTwice = (card: Card) => {
    if (justDragged.current) return;
    dismissToast();
    setMoving({ card, kind: kindFor(card), mode: 'tap' });
  };

  const dueLabel = (card: Card) =>
    kindFor(card) === 'oneTime' && card.dueDate !== null && card.dueDate < today
      ? `Due ${formatShortDate(card.dueDate)}`
      : undefined;

  const closeSheet = () => {
    (sheet === 'skipped' ? skippedPile : donePile).current?.focus();
    setSheet(null);
  };

  /** Puts a finished card back on the table, and closes the sheet to show it there. */
  const putBack = async (card: Card) => {
    setSheet(null);
    if (busy.current.has(card.id)) return;
    busy.current.add(card.id);
    try {
      const change = await putBackOnTable(card.id);
      if (!change) return;
      showToast({
        message: `Back on Today: “${card.title}”`,
        actionLabel: 'Undo',
        onAction: () => void undoPutBack(change),
      });
    } finally {
      busy.current.delete(card.id);
    }
  };

  const closeMenu = useCallback(() => {
    setMoving(null);
  }, []);

  const dragStart = ({ active }: DragStartEvent) => {
    const card = view.slots.find((s) => s.card.id === active.id)?.card;
    if (!card) return;
    dismissToast();
    setMoving({ card, kind: kindFor(card), mode: 'drag' });
  };
  const dragEnd = ({ over }: DragEndEvent) => {
    dragEnded();
    if (moving && over) move(moving.card, moving.kind, { tabId: String(over.id) });
    else setMoving(null);
  };

  return (
    <Page
      title="Today"
      subtitle={formatLongDate(today)}
      actions={
        view.hasGaps ? (
          <Button size="small" onClick={() => void condense()}>
            Condense
          </Button>
        ) : undefined
      }
    >
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        // The folders appear and slide in after the card is picked up, so where they are
        // keeps changing: re-measure them while a card is carried.
        measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging, frequency: 100 } }}
        onDragStart={dragStart}
        onDragCancel={() => {
          dragEnded();
          setMoving(null);
        }}
        onDragEnd={dragEnd}
      >
        <CatchUpBanner />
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
                        <Draggable id={card.id}>
                          <TodayCard
                            card={card}
                            kind={kindFor(card)}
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
                            onSkipTwice={
                              kindFor(card) === 'recurring'
                                ? () => {
                                    skipTwice(card);
                                  }
                                : undefined
                            }
                            tag={dueLabel(card)}
                            metrics={<CardMetricsStrip card={card} />}
                          />
                        </Draggable>
                      </MotionCard>
                    </CardSlot>
                  ),
                )}
              </CardSlotGrid>
            )}
            <CompletedPile
              cards={view.pile}
              buttonRef={donePile}
              onOpen={() => {
                dismissToast();
                setSheet('done');
              }}
            />
            <CompletedPile
              cards={view.skippedPile}
              label="Skipped today"
              variant="skipped"
              buttonRef={skippedPile}
              onOpen={() => {
                dismissToast();
                setSheet('skipped');
              }}
            />
          </LayoutGroup>
        </div>
        <FolderMenu
          card={moving?.card ?? null}
          kind={moving?.kind ?? 'oneTime'}
          tabs={folders}
          mode={moving?.mode ?? 'drag'}
          today={today}
          onFile={(target) => {
            if (moving) move(moving.card, moving.kind, target);
          }}
          onClose={closeMenu}
        />
        <FinishedSheet
          open={sheet !== null}
          section={sheet ?? 'done'}
          done={view.pile}
          skipped={view.skippedPile}
          canPutBack={view.canPutBack}
          onPutBack={(card) => void putBack(card)}
          onClose={closeSheet}
        />
        <DragOverlay dropAnimation={null} modifiers={[centreUnderPointer]}>
          {moving?.mode === 'drag' && (
            <div className={styles.dragOverlay}>
              <MiniCard categoryId={moving.card.categoryId} title={moving.card.title} width={120} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </Page>
  );
}
