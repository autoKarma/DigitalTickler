import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { typeName } from '@domain/cards/typeOptions';
import { LayoutGroup } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { goBack, hrefForCard, hrefForRoutine, navigate } from '@app/router';
import {
  groupByRoutine,
  menuTabs,
  routineSpan,
  type CatchUpItem,
  type FileTarget,
} from '@domain/advance';
import { kindOf, type Card, type CardKind, type LocalDate, type Routine } from '@domain/model';
import { addDays, findTab } from '@domain/tabs';
import { centreUnderPointer, useCardSensors } from '@features/cardEditor/dragToTab';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { CompletedPile } from '@features/today/CompletedPile';
import { Draggable } from '@features/today/Draggable';
import { useDragClickGuard } from '@features/today/useDragClickGuard';
import { FolderMenu } from '@features/today/FolderMenu';
import { formatLongDate } from '@features/today/formatDate';
import { TodayCard } from '@features/today/TodayCard';
import { TodayRoutineCard } from '@features/today/TodayRoutineCard';
import { useRoutineCapacity, useSlotWidth } from '@features/today/useRoutineCapacity';
import { CardMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { HardToStartDialog } from '@features/hardToStart/HardToStartDialog';
import { pendingCatchUp, useAppStore, type CatchUpChange } from '@state/index';
import { Button } from '@ui/Button/Button';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { CarriedCard } from '@ui/motion/CarriedCard';
import { useFileDrop } from '@ui/motion/useFileDrop';
import { MotionCard } from '@ui/motion/MotionCard';
import { Page } from '@ui/Page/Page';
import { useTableTone } from '@ui/theme/useTableTone';
import { projectTag } from '@features/today/projectTag';
import styles from './CatchUp.module.css';
import { dropAnnouncements } from '@ui/dnd/announcements';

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
  /** A routine card being carried: dropping it skips the rest of that day (part 5.4). */
  routine?: { routine: Routine; items: CatchUpItem[] };
}

interface DayEntry {
  item: CatchUpItem;
  card: Card;
}

/** Drag ids: a daily card can be on several days. */
const dragId = (item: CatchUpItem) => `${item.cardId}|${item.date}`;

/** Drag ids of routine cards: a routine can be on several days (card ids never start so). */
const ROUTINE_DRAG = 'routine|';
const routineDragId = (routine: Routine, date: LocalDate) => `${ROUTINE_DRAG}${routine.id}|${date}`;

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
 * marked, catch-up closes; Finish leaves the rest blank. A routine's items for a day show
 * on one routine card, as on Today (part 5.4, D-111).
 */
export default function CatchUpPage() {
  useTableTone('past');
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const routines = useAppStore((s) => s.routines);
  const settings = useAppStore((s) => s.settings);
  const pastRecords = useAppStore((s) => s.pastRecords);
  const today = useAppStore((s) => s.today);
  const catchUpFrom = useAppStore((s) => s.catchUpFrom);
  const answerCatchUp = useAppStore((s) => s.answerCatchUp);
  const moveFromCatchUp = useAppStore((s) => s.moveFromCatchUp);
  const undoCatchUp = useAppStore((s) => s.undoCatchUp);
  const answerAllCatchUp = useAppStore((s) => s.answerAllCatchUp);
  const undoAllCatchUp = useAppStore((s) => s.undoAllCatchUp);
  const finishCatchUp = useAppStore((s) => s.finishCatchUp);
  const undoFinishCatchUp = useAppStore((s) => s.undoFinishCatchUp);
  const showToast = useAppStore((s) => s.showToast);
  const askIfHardToStart = useAppStore((s) => s.askIfHardToStart);
  const [asking, setAsking] = useState<Card | null>(null);
  const afterSkips = useAppStore((s) => s.settings.hardToStart.afterSkips);
  const closeAsking = useCallback(() => {
    setAsking(null);
  }, []);
  const dismissToast = useAppStore((s) => s.dismissToast);

  // The days are fixed when the screen opens; answered cards move to their day's pile.
  const [items] = useState(() =>
    pendingCatchUp({ cards, categories, pastRecords, today, catchUpFrom }),
  );
  const [moving, setMoving] = useState<Moving | null>(null);
  /** A dropped card slides into its folder, with the menu still open (11.1, D-179). */
  const filing = useFileDrop<Moving>();
  const menu = moving ?? filing.settling;
  const busy = useRef(new Set<string>());
  const { justDragged, dragEnded } = useDragClickGuard();
  const sensors = useCardSensors();
  const area = useRef<HTMLDivElement>(null);
  const capacity = useRoutineCapacity(
    useSlotWidth(area),
    settings.routineTextSize,
    settings.fontScale,
  );

  const byId = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const kindFor = (card: Card): CardKind => kindOf(card.categoryId, categories) ?? 'oneTime';
  const categoryName = (card: Card) => typeName(card, categories, settings.mode);
  const answerOf = (item: CatchUpItem) =>
    pastRecords.find((r) => r.cardId === item.cardId && r.date === item.date)?.outcome ?? null;
  const unanswered = items.filter((item) => answerOf(item) === null).length;
  const folders = useMemo(
    () => (menu ? menuTabs(menu.kind, today, settings) : []),
    [menu, today, settings],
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
      // A skip here counts toward "hard to start" too (WL 8.10, D-170).
      if (change.records.some((r) => r.outcome === 'skipped')) {
        if (await askIfHardToStart(change.after.id)) setAsking(change.after);
      }
    } finally {
      busy.current.delete(key);
    }
  };

  /** "Done: all" or "Skip the rest" on a past day's routine card, with one Undo. */
  const runAll = async (
    routine: Routine,
    dayItems: readonly CatchUpItem[],
    outcome: 'completed' | 'skipped',
  ) => {
    const date = dayItems[0]?.date;
    if (date === undefined) return;
    const key = routineDragId(routine, date);
    if (busy.current.has(key)) return;
    busy.current.add(key);
    try {
      const changes = await answerAllCatchUp(dayItems, outcome);
      if (changes.length === 0) return;
      const what =
        outcome === 'completed'
          ? `Done: all of “${routine.name}”`
          : `Skipped the rest of “${routine.name}”`;
      showToast({
        message: `${what} · ${formatShortDate(date)}`,
        actionLabel: 'Undo',
        onAction: () => void undoAllCatchUp(changes),
      });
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
  const move = ({ card, kind, item, routine }: Moving, target: FileTarget) => {
    setMoving(null);
    if (routine) {
      void runAll(routine.routine, routine.items, 'skipped');
      return;
    }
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
    const id = String(active.id);
    if (id.startsWith(ROUTINE_DRAG)) {
      const [, routineId, date] = id.split('|');
      const routine = routines.find((r) => r.id === routineId);
      const dayItems = items.filter(
        (i) =>
          i.date === date && answerOf(i) === null && byId.get(i.cardId)?.routineId === routineId,
      );
      const first = dayItems[0] && byId.get(dayItems[0].cardId);
      if (!routine || !first || !dayItems[0]) return;
      dismissToast();
      // The menu and the carried mini card show the routine's name.
      setMoving({
        card: { ...first, title: routine.name },
        kind: 'daily',
        item: dayItems[0],
        mode: 'drag',
        routine: { routine, items: dayItems },
      });
      return;
    }
    const item = items.find((i) => dragId(i) === active.id);
    const card = item && byId.get(item.cardId);
    if (!item || !card) return;
    dismissToast();
    setMoving({ card, kind: kindFor(card), item, mode: 'drag' });
  };
  const dragEnd = ({ over }: DragEndEvent) => {
    dragEnded();
    if (moving) filing.dropped(over?.id ?? null, moving);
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
        accessibility={{ announcements: dropAnnouncements }}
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
        <div ref={area}>
          <LayoutGroup>
            {byDay(items).map(([date, dayItems]) => {
              const heading = dayHeading(date);
              const entries = dayItems.flatMap((item): DayEntry[] => {
                const card = byId.get(item.cardId);
                return card ? [{ item, card }] : [];
              });
              // A card picked by tap is off the table while its folder is chosen.
              const isOpen = (e: DayEntry) =>
                answerOf(e.item) === null &&
                !(moving?.mode === 'tap' && dragId(moving.item) === dragId(e.item));
              const open = entries.filter(isOpen);
              // A routine's items on one routine card, where its first item was (D-111).
              const groups = groupByRoutine(entries, (e) => e.card, routines);
              const done = entries.filter((e) => answerOf(e.item) === 'completed');
              const prefix = `catch-up-${date}`;
              return (
                <section key={date} className={styles.day} aria-label={heading}>
                  <h2 className={styles.dayHeading}>{heading}</h2>
                  {open.length > 0 ? (
                    <CardSlotGrid label={`Cards for ${heading}`}>
                      {groups.map((group) => {
                        if (group.kind === 'routine') {
                          const { routine } = group;
                          const left = group.items.filter(isOpen);
                          if (left.length === 0) return null;
                          const itemOf = (card: Card) =>
                            left.find((e) => e.card.id === card.id)?.item;
                          return (
                            <CardSlot key={routine.id} span={routineSpan(left.length, capacity)}>
                              <MotionCard
                                layoutId={`${prefix}-routine-${routine.id}`}
                                layoutMode="position"
                                className={styles.slotCard}
                              >
                                <Draggable id={routineDragId(routine, date)} label={routine.name}>
                                  <TodayRoutineCard
                                    routine={routine}
                                    items={left.map((e) => e.card)}
                                    categoryId={left[0]?.card.categoryId ?? 'daily'}
                                    textSize={settings.routineTextSize}
                                    fontScale={settings.fontScale}
                                    overflowing={left.length > capacity[2]}
                                    onCompleteItem={(card) => {
                                      const item = itemOf(card);
                                      if (item) complete(item, card);
                                    }}
                                    onSkipItem={(card) => {
                                      const item = itemOf(card);
                                      if (item) skip(item, card);
                                    }}
                                    onCompleteAll={() => {
                                      if (justDragged.current) return;
                                      void runAll(
                                        routine,
                                        left.map((e) => e.item),
                                        'completed',
                                      );
                                    }}
                                    onSkipAll={() => {
                                      if (justDragged.current) return;
                                      void runAll(
                                        routine,
                                        left.map((e) => e.item),
                                        'skipped',
                                      );
                                    }}
                                    onEdit={() => {
                                      window.location.hash = hrefForRoutine(routine.id);
                                    }}
                                  />
                                </Draggable>
                              </MotionCard>
                            </CardSlot>
                          );
                        }
                        const { item, card } = group.value;
                        if (!isOpen(group.value)) return null;
                        return (
                          <CardSlot key={card.id}>
                            <MotionCard
                              layoutId={`${prefix}-${card.id}`}
                              className={styles.slotCard}
                            >
                              <Draggable id={dragId(item)} label={card.title}>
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
                                  project={projectTag(card, cards)}
                                  metrics={<CardMetricsStrip card={card} />}
                                />
                              </Draggable>
                            </MotionCard>
                          </CardSlot>
                        );
                      })}
                    </CardSlotGrid>
                  ) : (
                    <p className={styles.allMarked}>All marked.</p>
                  )}
                  <CompletedPile
                    cards={done.map((e) => e.card)}
                    routines={routines}
                    label={`Done ${heading}`}
                    inline
                    layoutPrefix={prefix}
                  />
                </section>
              );
            })}
          </LayoutGroup>
        </div>
        <div className={styles.footer}>
          <p className={styles.hint}>
            Anything you leave unmarked stays blank. Missed one-time cards stay on Today.
          </p>
          <Button variant="primary" onClick={() => void finish()}>
            Finish
          </Button>
        </div>
        <HardToStartDialog card={asking} afterSkips={afterSkips} onClose={closeAsking} />
        <FolderMenu
          card={menu?.card ?? null}
          kind={menu?.kind ?? 'oneTime'}
          tabs={folders}
          mode={menu?.mode ?? 'drag'}
          today={today}
          onFile={(target) => {
            if (moving) move(moving, target);
          }}
          onClose={closeMenu}
          pastDay={menu ? formatShortDate(menu.item.date) : undefined}
        />
        <DragOverlay dropAnimation={filing.dropAnimation} modifiers={[centreUnderPointer]}>
          {moving?.mode === 'drag' && (
            <div className={styles.dragOverlay}>
              <CarriedCard>
                <MiniCard
                  categoryId={moving.card.categoryId}
                  tabId={moving.card.tabId}
                  color={moving.card.color}
                  title={moving.card.title}
                  width={120}
                />
              </CarriedCard>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </Page>
  );
}
