import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { typeName } from '@domain/cards/typeOptions';
import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import { folderIdFromHash, hrefForCard, useHash } from '@app/router';
import {
  activePause,
  doneThisPeriod,
  folderCards,
  homeTab,
  projectLines,
  pullTabs,
  routineSpan,
  subtaskMenuTabs,
  type FileTarget,
  type ProjectLine,
  type SubtaskTarget,
} from '@domain/advance';
import { kindOf, type Card, type CardKind, type FolderView } from '@domain/model';
import { isFrequencyTab, tabLayout } from '@domain/tabs';
import { centreUnderPointer, useCardSensors } from '@features/cardEditor/dragToTab';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { CardMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { FolderMenu } from '@features/today/FolderMenu';
import { Draggable } from '@features/today/Draggable';
import { ProjectLines, SUBTASK_DRAG } from '@features/today/ProjectLines';
import { useDragClickGuard } from '@features/today/useDragClickGuard';
import { projectTag } from '@features/today/projectTag';
import { subtaskScheduledMessage } from '@features/today/subtaskMessages';
import { pausedLabel, pausedMoveMessage } from '@features/today/pausedLabel';
import { pulledLabel } from '@features/today/pulledLabel';
import { TodayCard } from '@features/today/TodayCard';
import { useProjectCapacity } from '@features/today/useRoutineCapacity';
import { useTableFit } from '@features/today/useTableFit';
import { useAppStore } from '@state/index';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { Page } from '@ui/Page/Page';
import { cardSwatch, doneSwatch, swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import todayStyles from '@features/today/Today.module.css';
import styles from './CardBox.module.css';
import { dropAnnouncements } from '@ui/dnd/announcements';

const edit = (card: Card) => {
  window.location.hash = hrefForCard(card.id);
};

interface Moving {
  card: Card;
  kind: CardKind;
  /** "drag": carried to a folder in the menu. "tap": the menu was opened from the right half. */
  mode: 'drag' | 'tap';
  /** A project's subtask being scheduled from its line (6.3a); `card` is its card. */
  subtask?: ProjectLine;
}

/**
 * One folder of the card box, opened by tapping its tab (part 6.4, D-117): the cards behind
 * it, as card faces like on Today or as a compact list (remembered). The left half of a card
 * completes it wherever it is: it goes to today's done pile, and a repeating card counts as
 * the day it was filed for. The right half moves it to another folder, with no skip; or hold
 * a card (or a project's subtask line) and drop it on a folder in the menu that slides out,
 * as on Today (D-126).
 */
export default function FolderPage() {
  const hash = useHash();
  const tabId = folderIdFromHash(hash);
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const cards = useAppStore((s) => s.cards);
  const today = useAppStore((s) => s.today);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const completeInBox = useAppStore((s) => s.completeInBox);
  const undoOnTable = useAppStore((s) => s.undoOnTable);
  const moveInBox = useAppStore((s) => s.moveInBox);
  const undoMoveInBox = useAppStore((s) => s.undoMoveInBox);
  const tickSubtask = useAppStore((s) => s.tickSubtask);
  const scheduleSubtask = useAppStore((s) => s.scheduleSubtask);
  const undoScheduleSubtask = useAppStore((s) => s.undoScheduleSubtask);
  const showToast = useAppStore((s) => s.showToast);
  const dismissToast = useAppStore((s) => s.dismissToast);

  const tab = useMemo(
    () => tabLayout(today, settings).tabs.find((t) => t.id === tabId) ?? null,
    [today, settings, tabId],
  );
  // Daily / Weekly / Monthly: cards done this week or month go to the bottom (D-173).
  const periodRecords = useAppStore((s) => s.periodRecords);
  const todayRecords = useAppStore((s) => s.todayRecords);
  const records = useMemo(() => [...periodRecords, ...todayRecords], [periodRecords, todayRecords]);
  const inFolder = useMemo(
    () => (tab ? folderCards({ cards, categories, today, settings, records }, tab.id) : []),
    [tab, cards, categories, today, settings, records],
  );
  const [moving, setMoving] = useState<Moving | null>(null);
  const busy = useRef(new Set<string>());
  const area = useRef<HTMLDivElement>(null);
  const fit = useTableFit(area, settings.cardsPerView);
  // Hold to pick a card up (a press alone must not start a drag, which would swallow the tap).
  const sensors = useCardSensors();
  const { justDragged, dragEnded } = useDragClickGuard();
  const projectCapacity = useProjectCapacity(fit?.cardWidth);
  const kindFor = (card: Card): CardKind => kindOf(card.categoryId, categories) ?? 'oneTime';
  const categoryName = (card: Card) => typeName(card, categories, settings.mode);
  const view = settings.folderView;
  const isPaused = (card: Card) => activePause(card, today) !== null;
  /**
   * A repeating card can only be pulled to an earlier day, if there is one (D-102); a paused
   * one moves anywhere (D-139).
   */
  const canMove = (card: Card) =>
    kindFor(card) !== 'recurring' ||
    isPaused(card) ||
    repeatsHere(card) ||
    pullTabs(card, today, settings).length > 0;
  /**
   * Daily / Weekly / Monthly: a Weekly or Monthly card, which can be done today ("Do it
   * today", or dropped on Daily) or moved to the other tab (D-175).
   */
  const repeatsHere = (card: Card) =>
    settings.mode === 'broad' &&
    kindFor(card) === 'recurring' &&
    homeTab(card) !== null &&
    !isPaused(card);
  /** "Done this week" / "Done this month": shown a shade darker until it ends (D-175). */
  const doneLabel = (card: Card) => {
    if (settings.mode !== 'broad') return undefined;
    if (!doneThisPeriod(card, records, today, settings.weekStartsOn)) return undefined;
    return homeTab(card) === 'weekly' ? 'Done this week' : 'Done this month';
  };

  const once = async (id: string, action: () => Promise<void>) => {
    if (busy.current.has(id)) return;
    busy.current.add(id);
    try {
      await action();
    } finally {
      busy.current.delete(id);
    }
  };

  const complete = (card: Card) =>
    void once(card.id, async () => {
      const outcome = await completeInBox(card.id);
      if (!outcome) return;
      showToast({
        message: `Done: “${card.title}”`,
        actionLabel: 'Undo',
        onAction: () => void undoOnTable(outcome),
      });
    });

  const where = (target: FileTarget) =>
    'date' in target
      ? formatShortDate(target.date)
      : (tabLayout(today, settings).tabs.find((t) => t.id === target.tabId)?.label ?? target.tabId);

  const move = (card: Card, target: FileTarget) =>
    void once(card.id, async () => {
      const change = await moveInBox(card.id, target);
      if (!change) return;
      showToast({
        message: isPaused(card)
          ? pausedMoveMessage(card.title, change.after, today, where(target))
          : repeatsHere(card)
            ? 'tabId' in target && target.tabId === 'daily'
              ? `Doing “${card.title}” today`
              : `Moved “${card.title}” → ${where(target)}`
            : kindFor(card) === 'recurring'
              ? `Pulled “${card.title}” → ${where(target)}`
              : `Moved “${card.title}” → ${where(target)}`,
        actionLabel: 'Undo',
        onAction: () => void undoMoveInBox(change),
      });
    });

  const schedule = (row: ProjectLine, target: SubtaskTarget) => {
    const card = row.card;
    if (!card) return;
    void once(card.id, async () => {
      const change = await scheduleSubtask(card.id, target);
      if (!change) return;
      showToast({
        message: subtaskScheduledMessage(row.line.text.trim(), target, today, settings),
        actionLabel: 'Undo',
        onAction: () => void undoScheduleSubtask(change),
      });
    });
  };

  const repeating = moving !== null && !moving.subtask && repeatsHere(moving.card);
  const pulling =
    moving !== null &&
    !moving.subtask &&
    moving.kind === 'recurring' &&
    !isPaused(moving.card) &&
    !repeating;

  const closeMenu = useCallback(() => {
    setMoving(null);
  }, []);

  /** Puts a card in a folder or on a date, or schedules a subtask there. */
  const file = (target: FileTarget) => {
    const current = moving;
    setMoving(null);
    if (!current) return;
    if (current.subtask) schedule(current.subtask, target);
    else move(current.card, target);
  };

  const dragStart = ({ active }: DragStartEvent) => {
    const id = String(active.id);
    dismissToast();
    if (id.startsWith(SUBTASK_DRAG)) {
      const cardId = id.slice(SUBTASK_DRAG.length);
      const subtask = cards.find((c) => c.id === cardId);
      const project = subtask && cards.find((c) => c.id === subtask.projectId);
      const row =
        project &&
        projectLines(
          project,
          cards.filter((c) => c.projectId === project.id),
          today,
          settings,
        ).find((r) => r.card?.id === cardId);
      if (row?.card) setMoving({ card: row.card, kind: 'oneTime', mode: 'drag', subtask: row });
      return;
    }
    const card = inFolder.find((c) => c.id === id);
    if (card) setMoving({ card, kind: kindFor(card), mode: 'drag' });
  };

  const dragEnd = ({ over }: DragEndEvent) => {
    dragEnded();
    if (moving && over) file({ tabId: String(over.id) });
    else setMoving(null);
  };

  const setView = (next: FolderView) => {
    if (next !== view) void updateSettings({ folderView: next });
  };

  if (!tab) {
    return (
      <Page title="Card box">
        <p className={styles.empty}>This folder isn’t in your card box.</p>
      </Page>
    );
  }

  return (
    <Page
      title={tab.label}
      actions={
        <div className={styles.viewSwitch} role="group" aria-label="Show cards as">
          {(['cards', 'list'] as const).map((option) => (
            <button
              key={option}
              type="button"
              className={styles.viewOption}
              aria-pressed={view === option}
              onClick={() => {
                setView(option);
              }}
            >
              {option === 'cards' ? 'Cards' : 'List'}
            </button>
          ))}
        </div>
      }
    >
      <DndContext
        accessibility={{ announcements: dropAnnouncements }}
        sensors={sensors}
        collisionDetection={pointerWithin}
        // The folders slide in after the card is picked up: re-measure them while it's carried.
        measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging, frequency: 100 } }}
        onDragStart={dragStart}
        onDragCancel={() => {
          dragEnded();
          setMoving(null);
        }}
        onDragEnd={dragEnd}
      >
        <div ref={area} className={styles.folder}>
          {inFolder.length === 0 && <p className={styles.empty}>No cards behind {tab.label}.</p>}
          {inFolder.length > 0 && view === 'list' && (
            <FolderList
              cards={inFolder}
              categoryName={categoryName}
              doneLabel={doneLabel}
              canDrag={canMove}
              justDragged={justDragged}
            />
          )}
          {inFolder.length > 0 && view === 'cards' && (
            <CardSlotGrid label={`Cards behind ${tab.label}`} fit={fit} skipOffscreen>
              {inFolder.map((card) => {
                const kind = kindFor(card);
                const lines =
                  kind === 'project'
                    ? projectLines(
                        card,
                        cards.filter((c) => c.projectId === card.id),
                        today,
                        settings,
                      )
                    : null;
                const span = lines ? routineSpan(lines.length, projectCapacity) : 1;
                return (
                  <CardSlot key={card.id} span={span}>
                    <div className={styles.slotCard}>
                      {/* A repeating card is pulled to an earlier day, if any (D-102). */}
                      <Draggable id={card.id} label={card.title} disabled={!canMove(card)}>
                        <TodayCard
                          card={card}
                          kind={kind}
                          categoryLabel={categoryName(card)}
                          onComplete={() => {
                            if (!justDragged.current) complete(card);
                          }}
                          onSkip={() => {
                            if (justDragged.current) return;
                            dismissToast();
                            setMoving({ card, kind, mode: 'tap' });
                          }}
                          onEdit={() => {
                            edit(card);
                          }}
                          inBox
                          noMove={!canMove(card)}
                          done={doneLabel(card)}
                          pulled={pulledLabel(card, today)}
                          paused={pausedLabel(card, today)}
                          project={projectTag(card, cards)}
                          fill={span > 1}
                          body={
                            lines && (
                              <ProjectLines
                                lines={lines}
                                overflowing={lines.length > projectCapacity[2]}
                                onTick={(row, checked) =>
                                  void tickSubtask(card.id, row.line.id, checked)
                                }
                                onOpen={(row) => {
                                  if (row.card && !justDragged.current) edit(row.card);
                                }}
                                onSchedule={(row) => {
                                  if (!row.card || justDragged.current) return;
                                  dismissToast();
                                  setMoving({
                                    card: row.card,
                                    kind: 'oneTime',
                                    mode: 'tap',
                                    subtask: row,
                                  });
                                }}
                              />
                            )
                          }
                          metrics={<CardMetricsStrip card={card} />}
                        />
                      </Draggable>
                    </div>
                  </CardSlot>
                );
              })}
            </CardSlotGrid>
          )}
        </div>
        <FolderMenu
          card={moving?.card ?? null}
          kind={moving?.kind ?? 'oneTime'}
          // Every folder but this one, today first; a repeating card: the earlier days (D-102).
          tabs={
            !moving
              ? []
              : repeating
                ? tabLayout(today, settings).tabs.filter(
                    (t) =>
                      t.id === 'daily' || (isFrequencyTab(t.id) && t.id !== homeTab(moving.card)),
                  )
                : pulling
                  ? pullTabs(moving.card, today, settings)
                  : subtaskMenuTabs(today, settings).filter((t) => t.id !== tab.id)
          }
          pull={pulling}
          doToday={
            repeating
              ? () => {
                  file({ tabId: 'daily' });
                }
              : undefined
          }
          mode={moving?.mode ?? 'tap'}
          today={today}
          fromBox={!moving?.subtask}
          onFile={file}
          onClose={closeMenu}
          schedule={
            moving?.subtask && {
              name: moving.subtask.line.text.trim(),
              scheduled: moving.subtask.place !== null,
              onBack: () => {
                const row = moving.subtask;
                setMoving(null);
                if (row) schedule(row, 'project');
              },
            }
          }
        />
        <DragOverlay dropAnimation={null} modifiers={[centreUnderPointer]}>
          {moving?.mode === 'drag' && (
            <div className={todayStyles.dragOverlay}>
              <MiniCard
                categoryId={moving.card.categoryId}
                tabId={moving.card.tabId}
                color={moving.card.color}
                title={moving.card.title}
                width={120}
              />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </Page>
  );
}

/** The compact list: one row per card, its color down the left; a tap opens its editor. */
function FolderList({
  cards,
  categoryName,
  doneLabel,
  canDrag,
  justDragged,
}: {
  cards: readonly Card[];
  categoryName: (card: Card) => string;
  /** "Done this week" / "Done this month" (D-175). */
  doneLabel: (card: Card) => string | undefined;
  /** A repeating card is pulled to an earlier day, if there is one (D-102). */
  canDrag: (card: Card) => boolean;
  /** Set for a moment after a drag ends, so letting go doesn't also open the card. */
  justDragged: RefObject<boolean>;
}) {
  const theme = useTheme();
  return (
    <ul className={styles.list} aria-label="Cards">
      {cards.map((card) => {
        const done = doneLabel(card);
        const swatch = cardSwatch(theme, card);
        return (
          <li key={card.id}>
            {/* Hold a row to drag it onto a folder in the slide-out menu (D-127). */}
            <Draggable id={card.id} label={card.title} disabled={!canDrag(card)}>
              <a
                className={styles.row}
                href={hrefForCard(card.id)}
                style={swatchVars(done === undefined ? swatch : doneSwatch(swatch))}
                data-drag-handle
                draggable={false}
                onClick={(event) => {
                  if (justDragged.current) event.preventDefault();
                }}
              >
                <span className={styles.rowTitle}>{card.title}</span>
                <span className={styles.rowKind}>
                  {done === undefined ? categoryName(card) : `✓ ${done}`}
                </span>
              </a>
            </Draggable>
          </li>
        );
      })}
    </ul>
  );
}
