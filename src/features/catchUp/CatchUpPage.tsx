import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { LayoutGroup } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { goBack, hrefForCard, navigate } from '@app/router';
import { menuTabs, type CatchUpItem, type FileTarget } from '@domain/advance';
import { kindOf, type Card, type CardKind, type LocalDate } from '@domain/model';
import { addDays, findTab } from '@domain/tabs';
import { centreUnderPointer, useCardSensors } from '@features/cardEditor/dragToTab';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { CompletedPile } from '@features/today/CompletedPile';
import { Draggable } from '@features/today/Draggable';
import { useDragClickGuard } from '@features/today/useDragClickGuard';
import { FolderMenu } from '@features/today/FolderMenu';
import { formatLongDate } from '@features/today/formatDate';
import { TodayCard } from '@features/today/TodayCard';
import { CardMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { pendingCatchUp, useAppStore, type CatchUpChange } from '@state/index';
import { Button } from '@ui/Button/Button';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { MotionCard } from '@ui/motion/MotionCard';
import { Page } from '@ui/Page/Page';
import { useTableTone } from '@ui/theme/useTableTone';
import styles from './CatchUp.module.css';

/** The past days to mark, newest first, each with its items. */
function byDay(items: readonly CatchUpItem[]): [LocalDate, CatchUpItem[]][] {
  const days = new Map<LocalDate, CatchUpItem[]>();
  for (const item of items) days.set(item.date, [...(days.get(item.date) ?? []), item]);
  return [...days.entries()].sort(([a], [b]) => (a < b ? 1 : -1));
}

interface Moving {
  card: Card;
  kind: CardKind;
  item: CatchUpItem;
  /** "drag": carried to a folder. "tap": opened from the Skip half (one tap or two). */
  mode: 'drag' | 'tap';
}

/** Drag ids: a daily card can be on several days. */
const dragId = (item: CatchUpItem) => `${item.cardId}|${item.date}`;

const edit = (card: Card) => {
  window.location.hash = hrefForCard(card.id);
};

/**
 * Catch-up (WL 8.8; D-084, D-086): past days of the last week laid out like Today, one
 * section per day, newest first, on a differently colored table. The cards work exactly as
 * on Today: tap the left half for done (it goes to that day's pile), the right half to skip
 * (a missed one-time card opens the folders, as on Today), with Undo. Hold a card to drag
 * it to a folder, and double-tap a recurring card's Skip half for a date (D-087). A missed one-time
 * card is the same card that is still on Today ("Also on Today"). When every card is
 * marked, catch-up closes; Finish leaves the rest blank.
 */
export default function CatchUpPage() {
  useTableTone('past');
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const settings = useAppStore((s) => s.settings);
  const pastRecords = useAppStore((s) => s.pastRecords);
  const today = useAppStore((s) => s.today);
  const catchUpFrom = useAppStore((s) => s.catchUpFrom);
  const answerCatchUp = useAppStore((s) => s.answerCatchUp);
  const moveFromCatchUp = useAppStore((s) => s.moveFromCatchUp);
  const undoCatchUp = useAppStore((s) => s.undoCatchUp);
  const finishCatchUp = useAppStore((s) => s.finishCatchUp);
  const undoFinishCatchUp = useAppStore((s) => s.undoFinishCatchUp);
  const showToast = useAppStore((s) => s.showToast);
  const dismissToast = useAppStore((s) => s.dismissToast);

  // The days are fixed when the screen opens; answered cards move to their day's pile.
  const [items] = useState(() =>
    pendingCatchUp({ cards, categories, pastRecords, today, catchUpFrom }),
  );
  const [moving, setMoving] = useState<Moving | null>(null);
  const busy = useRef(new Set<string>());
  const { justDragged, dragEnded } = useDragClickGuard();
  const sensors = useCardSensors();

  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const kindFor = (card: Card): CardKind => kindOf(card.categoryId, categories) ?? 'oneTime';
  const categoryName = (card: Card) => categories.find((c) => c.id === card.categoryId)?.name ?? '';
  const answerOf = (item: CatchUpItem) =>
    pastRecords.find((r) => r.cardId === item.cardId && r.date === item.date)?.outcome ?? null;
  const unanswered = items.filter((item) => answerOf(item) === null).length;
  const folders = useMemo(
    () => (moving ? menuTabs(moving.kind, today, settings) : []),
    [moving, today, settings],
  );

  // Everything marked: back to Today (the last Undo toast stays up there).
  const allMarked = items.length > 0 && unanswered === 0;
  useEffect(() => {
    if (allMarked) navigate('today');
  }, [allMarked]);

  /** One action at a time per card and day, then offers Undo (as on Today). */
  const run = async (
    item: CatchUpItem,
    action: () => Promise<CatchUpChange | null>,
    message: string,
  ) => {
    const key = `${item.cardId}|${item.date}`;
    if (busy.current.has(key)) return;
    busy.current.add(key);
    try {
      const change = await action();
      if (!change) return;
      showToast({ message, actionLabel: 'Undo', onAction: () => void undoCatchUp(change) });
    } finally {
      busy.current.delete(key);
    }
  };

  const complete = (item: CatchUpItem, card: Card) => {
    if (justDragged.current) return;
    void run(
      item,
      () => answerCatchUp(item, 'completed'),
      `Done: “${card.title}” · ${formatShortDate(item.date)}`,
    );
  };
  /** The folders, as on Today: from a tap (one-time) or a double tap (recurring). */
  const openFolders = (item: CatchUpItem, card: Card) => {
    if (justDragged.current) return;
    dismissToast();
    setMoving({ card, kind: kindFor(card), item, mode: 'tap' });
  };
  const skip = (item: CatchUpItem, card: Card) => {
    if (justDragged.current) return;
    if (kindFor(card) === 'oneTime') {
      openFolders(item, card);
      return;
    }
    void run(
      item,
      () => answerCatchUp(item, 'skipped'),
      `Skipped “${card.title}” · ${formatShortDate(item.date)}`,
    );
  };
  const move = ({ card, kind, item }: Moving, target: FileTarget) => {
    setMoving(null);
    const where =
      'date' in target
        ? formatShortDate(target.date)
        : (findTab(target.tabId, settings)?.label ?? target.tabId);
    const message =
      kind === 'daily'
        ? `Skipped “${card.title}” · ${formatShortDate(item.date)}`
        : `Skipped “${card.title}” → ${where}`;
    void run(item, () => moveFromCatchUp(item, target), message);
  };
  const dragStart = ({ active }: DragStartEvent) => {
    const item = items.find((i) => dragId(i) === active.id);
    const card = item && byId.get(item.cardId);
    if (!item || !card) return;
    dismissToast();
    setMoving({ card, kind: kindFor(card), item, mode: 'drag' });
  };
  const dragEnd = ({ over }: DragEndEvent) => {
    dragEnded();
    if (moving && over) move(moving, { tabId: String(over.id) });
    else setMoving(null);
  };
  const closeMenu = useCallback(() => {
    setMoving(null);
  }, []);

  const finish = async () => {
    const previous = await finishCatchUp();
    if (unanswered > 0) {
      showToast({
        message: 'Unmarked days left blank',
        actionLabel: 'Undo',
        onAction: () => void undoFinishCatchUp(previous),
      });
    }
    navigate('today');
  };

  const dayHeading = (date: LocalDate) =>
    date === addDays(today, -1) ? `Yesterday · ${formatLongDate(date)}` : formatLongDate(date);

  if (items.length === 0) {
    return (
      <Page title="Catch up" subtitle="Mark what you did on past days.">
        <div className={styles.nothing}>
          <p>Nothing to catch up on.</p>
          <Button variant="primary" onClick={goBack}>
            Back
          </Button>
        </div>
      </Page>
    );
  }

  return (
    <Page title="Catch up" subtitle="Mark what you did on past days.">
      <DndContext
        sensors={sensors}
        collisionDetection={pointerWithin}
        // The folders slide in after a card is picked up: re-measure them while dragging.
        measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging, frequency: 100 } }}
        onDragStart={dragStart}
        onDragCancel={() => {
          dragEnded();
          setMoving(null);
        }}
        onDragEnd={dragEnd}
      >
        <LayoutGroup>
          {byDay(items).map(([date, dayItems]) => {
            const heading = dayHeading(date);
            const entries = dayItems.flatMap((item) => {
              const card = byId.get(item.cardId);
              return card ? [{ item, card }] : [];
            });
            // A card picked by tap is off the table while its folder is chosen.
            const open = entries.filter(
              (e) =>
                answerOf(e.item) === null &&
                !(moving?.mode === 'tap' && dragId(moving.item) === dragId(e.item)),
            );
            const done = entries.filter((e) => answerOf(e.item) === 'completed');
            const prefix = `catch-up-${date}`;
            return (
              <section key={date} className={styles.day} aria-label={heading}>
                <h2 className={styles.dayHeading}>{heading}</h2>
                {open.length > 0 ? (
                  <CardSlotGrid label={`Cards for ${heading}`}>
                    {open.map(({ item, card }) => (
                      <CardSlot key={card.id}>
                        <MotionCard layoutId={`${prefix}-${card.id}`} className={styles.slotCard}>
                          <Draggable id={dragId(item)}>
                            <TodayCard
                              card={card}
                              kind={kindFor(card)}
                              categoryLabel={categoryName(card)}
                              onComplete={() => {
                                complete(item, card);
                              }}
                              onSkip={() => {
                                skip(item, card);
                              }}
                              onEdit={() => {
                                edit(card);
                              }}
                              onSkipTwice={
                                kindFor(card) === 'recurring'
                                  ? () => {
                                      openFolders(item, card);
                                    }
                                  : undefined
                              }
                              tag={kindFor(card) === 'oneTime' ? 'Also on Today' : undefined}
                              metrics={<CardMetricsStrip card={card} />}
                            />
                          </Draggable>
                        </MotionCard>
                      </CardSlot>
                    ))}
                  </CardSlotGrid>
                ) : (
                  <p className={styles.allMarked}>All marked.</p>
                )}
                <CompletedPile
                  cards={done.map((e) => e.card)}
                  label={`Done ${heading}`}
                  inline
                  layoutPrefix={prefix}
                />
              </section>
            );
          })}
        </LayoutGroup>
        <div className={styles.footer}>
          <p className={styles.hint}>
            Anything you leave unmarked stays blank. Missed one-time cards stay on Today.
          </p>
          <Button variant="primary" onClick={() => void finish()}>
            Finish
          </Button>
        </div>
        <FolderMenu
          card={moving?.card ?? null}
          kind={moving?.kind ?? 'oneTime'}
          tabs={folders}
          mode={moving?.mode ?? 'drag'}
          today={today}
          onFile={(target) => {
            if (moving) move(moving, target);
          }}
          onClose={closeMenu}
          pastDay={moving ? formatShortDate(moving.item.date) : undefined}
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
