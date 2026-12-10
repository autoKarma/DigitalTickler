import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  pointerWithin,
  useDroppable,
  type CollisionDetection,
  type DragEndEvent,
  type DragMoveEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { typeName } from '@domain/cards/typeOptions';
import { LayoutGroup, useReducedMotion } from 'framer-motion';
import { CarriedCard } from '@ui/motion/CarriedCard';
import { useFileDrop } from '@ui/motion/useFileDrop';
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { hrefForCard, hrefForRoutine, navigate } from '@app/router';
import {
  menuTabs,
  placeCard,
  projectLines,
  routineSpan,
  subtaskMenuTabs,
  tableItems,
  type FileTarget,
  type ProjectLine,
  type SubtaskTarget,
  type TableEntry,
} from '@domain/advance';
import {
  kindOf,
  type Card,
  type CardKind,
  type DayPart,
  type LocalDate,
  type Routine,
} from '@domain/model';
import { addDays, findTab, tabLayout } from '@domain/tabs';
import { centreUnderPointer, useCardSensors } from '@features/cardEditor/dragToTab';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { CardMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { todayView, useAppStore, type TableOutcome, type ToastMessage } from '@state/index';
import { Button } from '@ui/Button/Button';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { MotionCard } from '@ui/motion/MotionCard';
import { Page } from '@ui/Page/Page';
import { HardToStartDialog } from '@features/hardToStart/HardToStartDialog';
import { CatchUpBanner } from './CatchUpBanner';
import { ReviewBanner } from './ReviewBanner';
import { CompletedPile } from './CompletedPile';
import { Draggable } from './Draggable';
import { useDragClickGuard } from './useDragClickGuard';
import { FinishedSheet } from './FinishedSheet';
import { FolderMenu } from './FolderMenu';
import { formatLongDate } from './formatDate';
import { TodayRoutineCard } from './TodayRoutineCard';
import { useProjectCapacity, useRoutineCapacity } from './useRoutineCapacity';
import { TodayCard } from './TodayCard';
import { useTableFit } from './useTableFit';
import { projectTag } from './projectTag';
import { ProjectLines, SUBTASK_DRAG } from './ProjectLines';
import { subtaskScheduledMessage } from './subtaskMessages';
import { pulledLabel } from './pulledLabel';
import styles from './Today.module.css';
import { dragLabel, dropAnnouncements } from '@ui/dnd/announcements';
import { AreaBars } from './AreaBars';
import { AREA_DROP, SLOT_DROP, dropOnTable, entryAreas, entryId } from './areas';
import { dayTitle, setDayOffset, useDayOffset } from './dayPager';
import { OtherDay } from './OtherDay';
import { useDaySwipe } from './useDaySwipe';
import { DAY_PAGER_DAYS } from '@domain/advance';

const edit = (card: Card) => {
  window.location.hash = hrefForCard(card.id);
};

interface Moving {
  card: Card;
  kind: CardKind;
  mode: 'drag' | 'tap';
  /** A routine card being carried: dropping it skips the rest of the routine (D-108). */
  routine?: { routine: Routine; items: Card[] };
  /** A project's subtask being scheduled from its line (6.3a, D-121); `card` is its card. */
  subtask?: ProjectLine;
}

/** Drag ids of routine cards on the table (card ids never contain this). */
const ROUTINE_DRAG = 'routine|';

const onTable = (id: string) => id.startsWith(SLOT_DROP) || id.startsWith(AREA_DROP);

/**
 * Where a carried card is (D-182, D-184): a folder first (the menu lies over the table),
 * then an area bar, then a card or gap on the table.
 */
const tableOrFolder: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  const folders = hits.filter((hit) => !onTable(String(hit.id)));
  if (folders.length > 0) return folders;
  const bars = hits.filter((hit) => String(hit.id).startsWith(AREA_DROP));
  return bars.length > 0 ? bars : hits;
};

/**
 * A slot on the Today table, in its area's tone, with the area's name above the first one
 * (D-182). While a card is carried, it is a drop target: the card goes just before it, or
 * after it when held over its right half.
 */
function AreaSlot({
  id,
  span,
  part,
  label,
  areaName,
  droppable,
  drop,
  children,
}: {
  id: string;
  span?: 1 | 2 | 3;
  part: DayPart | undefined;
  label: string | undefined;
  areaName: string;
  droppable: boolean;
  drop: 'before' | 'after' | undefined;
  children?: ReactNode;
}) {
  const { setNodeRef } = useDroppable({
    id: `${SLOT_DROP}${id}`,
    disabled: !droppable,
    data: dragLabel(areaName),
  });
  return (
    <CardSlot slotRef={setNodeRef} span={span} area={part} areaLabel={label} drop={drop}>
      {children}
    </CardSlot>
  );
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
  const askIfHardToStart = useAppStore((s) => s.askIfHardToStart);
  const [asking, setAsking] = useState<Card | null>(null);
  const afterSkips = useAppStore((s) => s.settings.hardToStart.afterSkips);
  const closeAsking = useCallback(() => {
    setAsking(null);
  }, []);
  const moveOnTable = useAppStore((s) => s.moveOnTable);
  const undoOnTable = useAppStore((s) => s.undoOnTable);
  const tickSubtask = useAppStore((s) => s.tickSubtask);
  const scheduleSubtask = useAppStore((s) => s.scheduleSubtask);
  const undoScheduleSubtask = useAppStore((s) => s.undoScheduleSubtask);
  const putBackOnTable = useAppStore((s) => s.putBackOnTable);
  const undoPutBack = useAppStore((s) => s.undoPutBack);
  const condense = useAppStore((s) => s.condense);
  const arrangeOnTable = useAppStore((s) => s.arrangeOnTable);
  const completeAllOnTable = useAppStore((s) => s.completeAllOnTable);
  const skipAllOnTable = useAppStore((s) => s.skipAllOnTable);
  const undoAllOnTable = useAppStore((s) => s.undoAllOnTable);
  const routines = useAppStore((s) => s.routines);
  const showToast = useAppStore((s) => s.showToast);
  const startFollowUp = useAppStore((s) => s.startFollowUp);
  const dismissToast = useAppStore((s) => s.dismissToast);

  const view = useMemo(
    () => todayView(settings, categories, cards, todayRecords, table, today, routines),
    [settings, categories, cards, todayRecords, table, today, routines],
  );
  /** The card being moved to a folder: carried (drag) or picked by tapping its Skip half. */
  const [moving, setMoving] = useState<Moving | null>(null);
  /** A dropped card slides into its folder, with the menu still open (11.1, D-179). */
  const filing = useFileDrop<Moving>();
  /** What the folder menu shows: the card being moved, or the one sliding into a folder. */
  const menu = moving ?? filing.settling;
  const busy = useRef(new Set<string>());
  const { justDragged, dragEnded } = useDragClickGuard();
  const area = useRef<HTMLDivElement>(null);
  const fit = useTableFit(area, settings.cardsPerView);
  const sensors = useCardSensors();
  /** While a card is carried over the table: the slot it is over, and which half (D-182). */
  const [dropAt, setDropAt] = useState<{ id: string; after: boolean } | null>(null);
  /** The Finished today sheet, opened from one of the piles (D-100). */
  const [sheet, setSheet] = useState<'done' | 'skipped' | null>(null);
  const donePile = useRef<HTMLButtonElement>(null);
  const skippedPile = useRef<HTMLButtonElement>(null);

  /** The day shown: today, or up to a week before or after (13.5, D-198, D-200). */
  const dayOffset = useDayOffset();
  const shownDate = dayOffset === 0 ? today : addDays(today, dayOffset);
  const inReach = (step: 1 | -1) => Math.abs(dayOffset + step) <= DAY_PAGER_DAYS;
  const goDay = (step: 1 | -1) => {
    if (inReach(step)) setDayOffset(dayOffset + step);
  };
  const dayContent = useRef<HTMLDivElement>(null);
  const daySwipe = useDaySwipe(
    dayContent,
    goDay,
    inReach,
    // A card carried or tapped open, a sheet or a question: the swipe is theirs.
    () => moving !== null || sheet !== null || asking !== null,
  );
  const reducedMotion = useReducedMotion() ?? false;
  const lastOffset = useRef(dayOffset);
  // The new day slides in from the side it was swiped from.
  useLayoutEffect(() => {
    const from = lastOffset.current;
    lastOffset.current = dayOffset;
    const element = dayContent.current;
    if (from === dayOffset || !element || reducedMotion || typeof element.animate !== 'function')
      return;
    const side = dayOffset > from ? 1 : -1;
    element.animate(
      [
        { transform: `translateX(${String(side * 24)}%)`, opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 200, easing: 'ease-out' },
    );
  }, [dayOffset, reducedMotion]);

  // A card picked by tap is off the table while its folder is chosen; a carried card stays
  // (faded) in its slot until it is dropped.
  const entries = view.entries.filter(
    (entry) =>
      !(
        entry.kind === 'card' &&
        moving?.mode === 'tap' &&
        !moving.subtask &&
        entry.card.id === moving.card.id
      ),
  );
  /** Each entry's area, and the first of each, for the tones and labels (D-182). */
  const areas = useMemo(
    () => entryAreas(entries, categories, table.placed),
    [entries, categories, table.placed],
  );
  /** A card tapped open on the table: its area, for the menu's time-of-day row (D-186). */
  const tappedId =
    settings.dayPartChoices && menu?.mode === 'tap' && !menu.subtask && !menu.routine
      ? menu.card.id
      : null;
  const tappedPart = useMemo(
    () =>
      tappedId === null
        ? undefined
        : tableItems(view.entries, categories, table.placed).find((item) => item.id === tappedId)
            ?.part,
    [tappedId, view.entries, categories, table.placed],
  );
  /** A card or routine carried around the table can be put in an area (not a subtask). */
  const arranging = moving?.mode === 'drag' && !moving.subtask;
  const movingId = moving?.routine ? moving.routine.routine.id : moving?.card.id;
  const slotProps = (id: string) => {
    const area = areas.get(id);
    return {
      id,
      part: area?.part,
      label: area?.first ? settings.dayPartNames[area.part] : undefined,
      areaName: area ? settings.dayPartNames[area.part] : '',
      droppable: arranging,
      drop:
        arranging && dropAt?.id === id && id !== movingId
          ? dropAt.after
            ? ('after' as const)
            : ('before' as const)
          : undefined,
    };
  };
  /** How many item lines fit on a routine card 1, 2 or 3 slots tall (WL 8.2, D-108). */
  const capacity = useRoutineCapacity(fit?.cardWidth, settings.routineTextSize, settings.fontScale);
  const projectCapacity = useProjectCapacity(fit?.cardWidth);
  /** A project card's subtasks, and how many slots its card takes (D-119). */
  const subtasksOf = (card: Card) => {
    if (kindFor(card) !== 'project') return null;
    const subtasks = cards.filter((c) => c.projectId === card.id);
    const lines = projectLines(card, subtasks, today, settings);
    return { lines, span: routineSpan(lines.length, projectCapacity) };
  };
  const kindFor = (card: Card): CardKind => kindOf(card.categoryId, categories) ?? 'oneTime';
  const categoryName = (card: Card) => typeName(card, categories, settings.mode);
  const folders = useMemo(
    () =>
      menu
        ? menu.subtask
          ? subtaskMenuTabs(today, settings)
          : menuTabs(menu.kind, today, settings)
        : [],
    [menu, today, settings],
  );

  /** Runs one action at a time per card, then offers Undo. */
  const run = async (
    card: Card,
    action: () => Promise<TableOutcome | null>,
    message: string,
    secondary?: ToastMessage['secondary'],
  ) => {
    if (busy.current.has(card.id)) return;
    busy.current.add(card.id);
    try {
      const outcome = await action();
      if (!outcome) return;
      showToast({
        message,
        actionLabel: 'Undo',
        onAction: () => void undoOnTable(outcome),
        ...(secondary && { secondary }),
      });
      // The third skip since it was last done or asked about (WL 8.10, D-170).
      if (outcome.records.some((r) => r.outcome === 'skipped')) {
        if (await askIfHardToStart(card.id)) setAsking(outcome.after);
      }
    } finally {
      busy.current.delete(card.id);
    }
  };

  /** Completes or skips every item still to do on a routine card, with one Undo. */
  const runAll = async (
    routine: Routine,
    items: readonly Card[],
    action: (ids: string[]) => Promise<TableOutcome[]>,
    message: string,
  ) => {
    const key = `${ROUTINE_DRAG}${routine.id}`;
    if (busy.current.has(key) || items.length === 0) return;
    busy.current.add(key);
    try {
      const outcomes = await action(items.map((c) => c.id));
      if (outcomes.length === 0) return;
      showToast({
        message,
        actionLabel: 'Undo',
        onAction: () => void undoAllOnTable(outcomes),
      });
    } finally {
      busy.current.delete(key);
    }
  };

  const completeAll = (routine: Routine, items: readonly Card[]) => {
    if (justDragged.current) return;
    void runAll(routine, items, completeAllOnTable, `Done: all of “${routine.name}”`);
  };

  const skipAll = (routine: Routine, items: readonly Card[]) => {
    if (justDragged.current) return;
    void runAll(routine, items, skipAllOnTable, `Skipped the rest of “${routine.name}”`);
  };

  /** A finished one-time card can be followed up from the toast (D-191, D-193). */
  const followUp = (card: Card): ToastMessage['secondary'] =>
    kindFor(card) === 'oneTime'
      ? {
          label: 'Follow up',
          onAction: () => {
            if (startFollowUp(card.id)) navigate('new');
          },
        }
      : undefined;

  const complete = (card: Card) => {
    if (justDragged.current) return;
    void run(card, () => completeOnTable(card.id), `Done: “${card.title}”`, followUp(card));
  };

  const skip = (card: Card) => {
    if (justDragged.current) return;
    const kind = kindFor(card);
    // One-time cards are skipped to a folder; ideas and projects are moved there (D-112).
    if (kind === 'oneTime' || kind === 'idea' || kind === 'project') {
      dismissToast();
      setMoving({ card, kind, mode: 'tap' });
    } else void run(card, () => skipOnTable(card.id), `Skipped “${card.title}”`);
  };

  /** The line of a subtask card, on its project's card. */
  const subtaskRow = (cardId: string): ProjectLine | undefined => {
    const card = cards.find((c) => c.id === cardId);
    const project = card && cards.find((c) => c.id === card.projectId);
    if (!project) return undefined;
    const subtasks = cards.filter((c) => c.projectId === project.id);
    return projectLines(project, subtasks, today, settings).find((r) => r.card?.id === cardId);
  };

  /** Taps a subtask line's schedule button: the folder menu opens for it (6.3a). */
  const scheduleFromLine = (row: ProjectLine) => {
    if (!row.card || justDragged.current) return;
    dismissToast();
    setMoving({ card: row.card, kind: 'oneTime', mode: 'tap', subtask: row });
  };

  /** Schedules a subtask, or sends it back to its project, then offers Undo. */
  const schedule = async (row: ProjectLine, target: SubtaskTarget) => {
    setMoving(null);
    const card = row.card;
    if (!card || busy.current.has(card.id)) return;
    busy.current.add(card.id);
    try {
      const change = await scheduleSubtask(card.id, target);
      if (!change) return;
      showToast({
        message: subtaskScheduledMessage(row.line.text.trim(), target, today, settings),
        actionLabel: 'Undo',
        onAction: () => void undoScheduleSubtask(change),
      });
    } finally {
      busy.current.delete(card.id);
    }
  };

  const move = (card: Card, kind: CardKind, target: FileTarget) => {
    setMoving(null);
    if (moving?.subtask) {
      void schedule(moving.subtask, target);
      return;
    }
    if (moving?.routine) {
      const { routine, items } = moving.routine;
      void runAll(routine, items, skipAllOnTable, `Skipped the rest of “${routine.name}”`);
      return;
    }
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

  /** Where a finished card goes back to, when that isn't Today (part 6.4). */
  const backTo = (card: Card): string | undefined => {
    const before = table.finished[card.id]?.before;
    if (!before) return undefined;
    const layout = tabLayout(today, settings);
    const tabId = placeCard(before, kindFor(before), today, layout);
    if (tabId === null || tabId === layout.tabFor(today)) return undefined;
    return findTab(tabId, settings)?.label ?? tabId;
  };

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
      const folder = backTo(card);
      showToast({
        message:
          folder === undefined
            ? `Back on Today: “${card.title}”`
            : `Back in ${folder}: “${card.title}”`,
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
    const id = String(active.id);
    if (id.startsWith(SUBTASK_DRAG)) {
      const row = subtaskRow(id.slice(SUBTASK_DRAG.length));
      if (!row?.card) return;
      dismissToast();
      setMoving({ card: row.card, kind: 'oneTime', mode: 'drag', subtask: row });
      return;
    }
    if (id.startsWith(ROUTINE_DRAG)) {
      const entry = view.entries.find(
        (e): e is Extract<TableEntry, { kind: 'routine' }> =>
          e.kind === 'routine' && `${ROUTINE_DRAG}${e.routine.id}` === id,
      );
      const first = entry?.items[0];
      if (!entry || !first) return;
      dismissToast();
      setMoving({
        // The menu and the carried mini card show the routine's name.
        card: { ...first, title: entry.routine.name },
        kind: 'daily',
        mode: 'drag',
        routine: { routine: entry.routine, items: entry.items },
      });
      return;
    }
    const card = view.slots.find((s) => s.card.id === active.id)?.card;
    if (!card) return;
    dismissToast();
    setMoving({ card, kind: kindFor(card), mode: 'drag' });
  };
  /** Which slot a carried card is over, and on which half (D-182). */
  const dragMove = ({ active, over }: DragMoveEvent) => {
    const id = over ? String(over.id) : '';
    const rect = active.rect.current.translated;
    if (!over || !id.startsWith(SLOT_DROP) || !rect) {
      if (dropAt !== null) setDropAt(null);
      return;
    }
    const slot = id.slice(SLOT_DROP.length);
    const after = rect.left + rect.width / 2 > over.rect.left + over.rect.width / 2;
    if (dropAt?.id !== slot || dropAt.after !== after) setDropAt({ id: slot, after });
  };
  const dragEnd = ({ over }: DragEndEvent) => {
    dragEnded();
    const at = dropAt;
    setDropAt(null);
    const overId = over ? String(over.id) : null;
    if (moving && overId !== null && onTable(overId)) {
      // On the table: the card goes into that area, where it was dropped (D-182).
      filing.dropped(null, moving);
      setMoving(null);
      if (!arranging || movingId === undefined) return;
      const items = tableItems(view.entries, categories, table.placed);
      const drop = dropOnTable(overId, at?.after ?? false, items, movingId);
      if (drop) void arrangeOnTable(movingId, drop.part, drop.index);
      return;
    }
    if (moving) filing.dropped(overId, moving);
    if (moving && overId !== null) move(moving.card, moving.kind, { tabId: overId });
    else setMoving(null);
  };

  return (
    <div className={styles.daySwipe} {...daySwipe}>
      <Page
        title={dayTitle(dayOffset, shownDate)}
        subtitle={formatLongDate(shownDate)}
        actions={
          <>
            {dayOffset === 0 && view.hasGaps && (
              <Button size="small" onClick={() => void condense()}>
                Condense
              </Button>
            )}
            <DayNav
              offset={dayOffset}
              date={shownDate}
              canGo={inReach}
              onGo={goDay}
              onToday={() => {
                setDayOffset(0);
              }}
            />
          </>
        }
      >
        <div ref={dayContent}>
          {dayOffset === 0 ? renderTable() : <OtherDay date={shownDate} today={today} />}
        </div>
      </Page>
    </div>
  );

  // A render function, not a component: the table keeps its state between renders.
  function renderTable() {
    return (
      <DndContext
        accessibility={{ announcements: dropAnnouncements }}
        sensors={sensors}
        collisionDetection={tableOrFolder}
        // The folders appear and slide in after the card is picked up, so where they are
        // keeps changing: re-measure them while a card is carried.
        measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging, frequency: 100 } }}
        onDragStart={dragStart}
        onDragMove={dragMove}
        onDragCancel={() => {
          dragEnded();
          setDropAt(null);
          setMoving(null);
        }}
        onDragEnd={dragEnd}
      >
        <CatchUpBanner />
        <ReviewBanner />
        <div ref={area} className={styles.table}>
          <LayoutGroup>
            {!entries.some((entry) => !entry.gap) && (
              <p className={styles.empty}>
                {view.pile.length > 0 ? 'All done for today.' : 'Nothing on today’s tab.'}
              </p>
            )}
            {entries.length > 0 && (
              <CardSlotGrid
                label="Today’s cards"
                fit={fit}
                areas={arranging ? 'carrying' : 'shown'}
              >
                {entries.map((entry) => {
                  if (entry.kind === 'routine') {
                    const { routine, items, gap } = entry;
                    if (gap) return <AreaSlot key={routine.id} {...slotProps(routine.id)} />;
                    const span = routineSpan(items.length, capacity);
                    return (
                      <AreaSlot key={routine.id} span={span} {...slotProps(routine.id)}>
                        <MotionCard
                          layoutId={`today-routine-${routine.id}`}
                          layoutMode="position"
                          className={styles.slotCard}
                        >
                          <Draggable id={`${ROUTINE_DRAG}${routine.id}`} label={routine.name}>
                            <TodayRoutineCard
                              routine={routine}
                              items={items}
                              categoryId={items[0]?.categoryId ?? 'daily'}
                              textSize={settings.routineTextSize}
                              fontScale={settings.fontScale}
                              overflowing={items.length > capacity[2]}
                              onCompleteItem={complete}
                              onSkipItem={skip}
                              onCompleteAll={() => {
                                completeAll(routine, items);
                              }}
                              onSkipAll={() => {
                                skipAll(routine, items);
                              }}
                              onEdit={() => {
                                window.location.hash = hrefForRoutine(routine.id);
                              }}
                            />
                          </Draggable>
                        </MotionCard>
                      </AreaSlot>
                    );
                  }
                  const { card, gap } = entry;
                  const project = gap ? null : subtasksOf(card);
                  return gap ? (
                    <AreaSlot key={card.id} {...slotProps(entryId(entry))} />
                  ) : (
                    <AreaSlot key={card.id} span={project?.span ?? 1} {...slotProps(card.id)}>
                      <MotionCard layoutId={`today-${card.id}`} className={styles.slotCard}>
                        <Draggable id={card.id} label={card.title}>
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
                            pulled={pulledLabel(card, today)}
                            project={projectTag(card, cards)}
                            fill={(project?.span ?? 1) > 1}
                            body={
                              project && (
                                <ProjectLines
                                  lines={project.lines}
                                  overflowing={project.lines.length > projectCapacity[2]}
                                  onTick={(row, checked) =>
                                    void tickSubtask(card.id, row.line.id, checked)
                                  }
                                  onOpen={(row) => {
                                    if (row.card && !justDragged.current) edit(row.card);
                                  }}
                                  onSchedule={scheduleFromLine}
                                />
                              )
                            }
                            metrics={<CardMetricsStrip card={card} />}
                          />
                        </Draggable>
                      </MotionCard>
                    </AreaSlot>
                  );
                })}
              </CardSlotGrid>
            )}
            <CompletedPile
              cards={view.pile}
              routines={routines}
              buttonRef={donePile}
              onOpen={() => {
                dismissToast();
                setSheet('done');
              }}
            />
            <CompletedPile
              cards={view.skippedPile}
              routines={routines}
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
          card={menu?.card ?? null}
          kind={menu?.kind ?? 'oneTime'}
          tabs={folders}
          mode={menu?.mode ?? 'drag'}
          today={today}
          onFile={(target) => {
            if (moving) move(moving.card, moving.kind, target);
          }}
          onClose={closeMenu}
          schedule={
            menu?.subtask && {
              name: menu.subtask.line.text.trim(),
              scheduled: menu.subtask.place !== null,
              onBack: () => {
                if (moving?.subtask) void schedule(moving.subtask, 'project');
              },
            }
          }
          area={
            tappedId !== null && tappedPart !== undefined
              ? {
                  names: settings.dayPartNames,
                  current: tappedPart,
                  onMove: (part) => {
                    setMoving(null);
                    void arrangeOnTable(tappedId, part);
                  },
                }
              : undefined
          }
        />
        <AreaBars shown={arranging} names={settings.dayPartNames} />
        <HardToStartDialog card={asking} afterSkips={afterSkips} onClose={closeAsking} />
        <FinishedSheet
          open={sheet !== null}
          section={sheet ?? 'done'}
          done={view.pile}
          skipped={view.skippedPile}
          canPutBack={view.canPutBack}
          onPutBack={(card) => void putBack(card)}
          onClose={closeSheet}
          backTo={backTo}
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
    );
  }
}

/** ‹ and › to the day before and after (13.5, D-200), and back to today from another day. */
function DayNav({
  offset,
  date,
  canGo,
  onGo,
  onToday,
}: {
  offset: number;
  date: LocalDate;
  canGo: (step: 1 | -1) => boolean;
  onGo: (step: 1 | -1) => void;
  onToday: () => void;
}) {
  const name = (step: 1 | -1) => dayTitle(offset + step, addDays(date, step));
  return (
    <div className={styles.dayNav}>
      <Button
        size="small"
        variant="quiet"
        aria-label={`Previous day: ${name(-1)}`}
        disabled={!canGo(-1)}
        onClick={() => {
          onGo(-1);
        }}
      >
        ‹
      </Button>
      {offset !== 0 && (
        <Button size="small" onClick={onToday}>
          Today
        </Button>
      )}
      <Button
        size="small"
        variant="quiet"
        aria-label={`Next day: ${name(1)}`}
        disabled={!canGo(1)}
        onClick={() => {
          onGo(1);
        }}
      >
        ›
      </Button>
    </div>
  );
}
