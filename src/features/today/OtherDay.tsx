/**
 * A day before or after today, on the Today screen (part 13.5, D-198, D-200). A past day
 * shows what was done, skipped and left unmarked; a day ahead shows the cards that come up
 * then, laid out by area as on Today, without daily cards or routines. A one-time or
 * recurring card on its own date can be finished from there (13.6, D-201): it goes onto
 * today's done pile, as if moved to today and done. A project works as on Today (D-202):
 * finished, moved, and its subtask lines ticked or scheduled. The pencil opens a card. On a
 * past day (13.7, D-203), a tap on a daily, recurring or one-time card offers a new mark:
 * done, skipped or none; other cards open.
 */
import { useCallback, useMemo, useRef, useState } from 'react';
import { typeName } from '@domain/cards/typeOptions';
import {
  canFinishAhead,
  cardTableOrder,
  futureDayCards,
  menuTabs,
  pastDay,
  pastMarkChoices,
  type PastChange,
  type PastMark,
  projectLines,
  routineSpan,
  subtaskMenuTabs,
  type FileTarget,
  type ProjectLine,
  type SubtaskTarget,
} from '@domain/advance';
import { tabLayout } from '@domain/tabs';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { kindOf, type Card, type CardKind, type LocalDate } from '@domain/model';
import { hrefForCard, navigate } from '@app/router';
import { CardMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { useAppStore } from '@state/index';
import { ChoiceButton } from '@features/cards/ChoiceButton';
import { Button } from '@ui/Button/Button';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { Sheet } from '@ui/Sheet/Sheet';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { FolderMenu } from './FolderMenu';
import { formatLongDate } from './formatDate';
import { ProjectLines } from './ProjectLines';
import { projectTag } from './projectTag';
import { subtaskScheduledMessage } from './subtaskMessages';
import { TodayCard } from './TodayCard';
import { useProjectCapacity } from './useRoutineCapacity';
import { useTableFit } from './useTableFit';
import styles from './Today.module.css';

const open = (card: Card) => {
  window.location.hash = hrefForCard(card.id);
};

export function OtherDay({ date, today }: { date: LocalDate; today: LocalDate }) {
  return date < today ? <PastDay date={date} today={today} /> : <FutureDay date={date} />;
}

/** A past day's card opened for a new mark (13.7). */
interface Marking {
  card: Card;
  kind: CardKind | undefined;
  current: PastMark;
}

function PastDay({ date, today }: { date: LocalDate; today: LocalDate }) {
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const records = useAppStore((s) => s.pastRecords);
  const settings = useAppStore((s) => s.settings);
  const changePastDay = useAppStore((s) => s.changePastDay);
  const undoCatchUp = useAppStore((s) => s.undoCatchUp);
  const showToast = useAppStore((s) => s.showToast);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const day = useMemo(
    () => pastDay({ cards, categories, records, date, today }),
    [cards, categories, records, date, today],
  );
  /** The card whose mark is being changed, then the one being skipped to a folder. */
  const [marking, setMarking] = useState<Marking | null>(null);
  const [skipping, setSkipping] = useState<Card | null>(null);
  const busy = useRef(false);
  const closeSheet = useCallback(() => {
    setMarking(null);
  }, []);
  const closeMenu = useCallback(() => {
    setSkipping(null);
  }, []);
  const short = formatShortDate(date);

  const select = (card: Card, current: PastMark) => {
    const kind = kindOf(card.categoryId, categories);
    if (pastMarkChoices(kind, current).length === 0) {
      open(card);
      return;
    }
    dismissToast();
    setMarking({ card, kind, current });
  };

  const run = async (card: Card, change: PastChange, where?: string) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const result = await changePastDay({ cardId: card.id, date }, change);
      if (!result) return;
      const back = result.before.status === 'done' && result.after.status === 'active';
      const message =
        change === 'completed'
          ? `Done: “${card.title}” · ${short}`
          : change === 'cleared'
            ? back
              ? `“${card.title}” is back on Today`
              : `Cleared “${card.title}” · ${short}`
            : change === 'skipped'
              ? `Skipped “${card.title}” · ${short}`
              : `Skipped “${card.title}” → ${where ?? ''}`;
      showToast({ message, actionLabel: 'Undo', onAction: () => void undoCatchUp(result) });
    } finally {
      busy.current = false;
    }
  };

  const choose = (mark: PastMark) => {
    const current = marking;
    setMarking(null);
    if (!current) return;
    if (mark === 'skipped' && current.kind === 'oneTime') {
      // As on Today and in catch-up: a one-time card is skipped to a new day (D-203).
      setSkipping(current.card);
      return;
    }
    void run(current.card, mark ?? 'cleared');
  };

  const where = (target: FileTarget) =>
    'date' in target
      ? formatShortDate(target.date)
      : (tabLayout(today, settings).tabs.find((t) => t.id === target.tabId)?.label ?? target.tabId);

  const section = (title: string, list: readonly Card[], none: string, current: PastMark) => (
    <section className={styles.daySection} aria-label={title}>
      <h2>
        {title}
        {list.length > 0 && <span className={styles.dayCount}> · {list.length}</span>}
      </h2>
      {list.length === 0 ? (
        <p className={styles.sheetNone}>{none}</p>
      ) : (
        <ul className={styles.dayList}>
          {list.map((card) => (
            <li key={card.id}>
              <MiniCard
                categoryId={card.categoryId}
                tabId={card.tabId}
                color={card.color}
                title={card.title}
                width={96}
                onSelect={() => {
                  select(card, current);
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  return (
    <div className={styles.pastDay}>
      {section('Done', day.done, 'Nothing done.', 'completed')}
      {section('Skipped', day.skipped, 'Nothing skipped.', 'skipped')}
      {section('Not marked', day.unmarked, 'Nothing left unmarked.', null)}
      {/* The sheet's and the menu's own taps and swipes don't change the day (D-200). */}
      <div
        className={styles.contents}
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
      >
        {marking && (
          <PastMarkSheet
            marking={marking}
            date={date}
            onChoose={choose}
            onOpen={() => {
              setMarking(null);
              open(marking.card);
            }}
            onClose={closeSheet}
          />
        )}
        <FolderMenu
          card={skipping}
          kind="oneTime"
          tabs={skipping ? menuTabs('oneTime', today, settings) : []}
          mode="tap"
          today={today}
          pastDay={short}
          onFile={(target) => {
            const card = skipping;
            setSkipping(null);
            if (card) void run(card, { skipTo: target }, where(target));
          }}
          onClose={closeMenu}
        />
      </div>
    </div>
  );
}

const MARK_NAMES = { completed: 'Done', skipped: 'Skipped' } as const;

/** What a past day's card can be marked instead (13.7, D-203), and Open card. */
function PastMarkSheet({
  marking: { card, kind, current },
  date,
  onChoose,
  onOpen,
  onClose,
}: {
  marking: Marking;
  date: LocalDate;
  onChoose: (mark: PastMark) => void;
  onOpen: () => void;
  onClose: () => void;
}) {
  const oneTime = kind === 'oneTime';
  const detail = (mark: PastMark): string => {
    if (mark === 'completed') return oneTime ? 'Finished that day.' : 'Done that day.';
    if (mark === 'skipped') return oneTime ? 'Choose a new day for it.' : 'Skipped that day.';
    if (oneTime && current === 'completed' && card.status === 'done')
      return 'Not done after all: back on today’s table.';
    return 'No mark: that day isn’t counted.';
  };
  return (
    <Sheet
      title={`“${card.title}”`}
      text={`${formatLongDate(date)} · ${current ? MARK_NAMES[current] : 'Not marked'}`}
      onClose={onClose}
    >
      <div className={styles.markList}>
        {pastMarkChoices(kind, current).map((mark) => (
          <ChoiceButton
            key={mark ?? 'clear'}
            label={mark ? `Mark ${MARK_NAMES[mark].toLowerCase()}` : 'Clear mark'}
            detail={detail(mark)}
            onClick={() => {
              onChoose(mark);
            }}
          />
        ))}
        <Button variant="secondary" onClick={onOpen}>
          Open card
        </Button>
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}

function FutureDay({ date }: { date: LocalDate }) {
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const settings = useAppStore((s) => s.settings);
  const today = useAppStore((s) => s.today);
  /** The cards, each with its area and whether it is the area's first (D-182). */
  const coming = useMemo(() => {
    const placed = futureDayCards({ cards, categories, date, today }).map((card) => ({
      card,
      part: cardTableOrder(card, categories).spot?.part,
    }));
    return placed.map((entry, i) => ({ ...entry, first: entry.part !== placed[i - 1]?.part }));
  }, [cards, categories, date, today]);
  const area = useRef<HTMLDivElement>(null);
  const fit = useTableFit(area, settings.cardsPerView);
  const completeInBox = useAppStore((s) => s.completeInBox);
  const undoOnTable = useAppStore((s) => s.undoOnTable);
  const showToast = useAppStore((s) => s.showToast);
  const startFollowUp = useAppStore((s) => s.startFollowUp);
  const busy = useRef(new Set<string>());
  const moveInBox = useAppStore((s) => s.moveInBox);
  const undoMoveInBox = useAppStore((s) => s.undoMoveInBox);
  const tickSubtask = useAppStore((s) => s.tickSubtask);
  const scheduleSubtask = useAppStore((s) => s.scheduleSubtask);
  const undoScheduleSubtask = useAppStore((s) => s.undoScheduleSubtask);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const projectCapacity = useProjectCapacity(fit?.cardWidth);
  /** A project being moved, or one of its subtasks being scheduled, by tap (D-202). */
  const [moving, setMoving] = useState<{ card: Card; subtask?: ProjectLine } | null>(null);
  const closeMenu = useCallback(() => {
    setMoving(null);
  }, [setMoving]);

  const once = async (id: string, action: () => Promise<void>) => {
    if (busy.current.has(id)) return;
    busy.current.add(id);
    try {
      await action();
    } finally {
      busy.current.delete(id);
    }
  };

  const where = (target: FileTarget) =>
    'date' in target
      ? formatShortDate(target.date)
      : (tabLayout(today, settings).tabs.find((t) => t.id === target.tabId)?.label ?? target.tabId);

  const move = (card: Card, target: FileTarget) =>
    void once(card.id, async () => {
      const change = await moveInBox(card.id, target);
      if (!change) return;
      showToast({
        message: `Moved “${card.title}” → ${where(target)}`,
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

  const file = (target: FileTarget) => {
    const current = moving;
    setMoving(null);
    if (!current) return;
    if (current.subtask) schedule(current.subtask, target);
    else move(current.card, target);
  };

  /** Finished ahead: done today, onto today's done pile, with Undo (13.6, D-201). */
  const finish = async (card: Card) => {
    if (busy.current.has(card.id)) return;
    busy.current.add(card.id);
    try {
      const outcome = await completeInBox(card.id);
      if (!outcome) return;
      const oneTime = kindOf(card.categoryId, categories) === 'oneTime';
      showToast({
        message: `Done today: “${card.title}”`,
        actionLabel: 'Undo',
        onAction: () => void undoOnTable(outcome),
        ...(oneTime && {
          secondary: {
            label: 'Follow up',
            onAction: () => {
              if (startFollowUp(card.id)) navigate('new');
            },
          },
        }),
      });
    } finally {
      busy.current.delete(card.id);
    }
  };

  return (
    <div ref={area} className={styles.table}>
      {coming.length === 0 ? (
        <p className={styles.empty}>Nothing comes up on this day.</p>
      ) : (
        <CardSlotGrid label="Cards on this day" fit={fit} areas="shown">
          {coming.map(({ card, part, first }) => {
            const kind = kindOf(card.categoryId, categories);
            const finishable = canFinishAhead(card, kind, date, today);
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
              <CardSlot
                key={card.id}
                span={span}
                area={part}
                areaLabel={first && part ? settings.dayPartNames[part] : undefined}
              >
                <div className={styles.slotCard}>
                  <TodayCard
                    card={card}
                    kind={kind ?? 'oneTime'}
                    categoryLabel={typeName(card, categories, settings.mode)}
                    onComplete={() => void finish(card)}
                    onSkip={() => {
                      dismissToast();
                      setMoving({ card });
                    }}
                    onEdit={() => {
                      open(card);
                    }}
                    disabled={!finishable}
                    // Only a project moves from here (D-202); nothing is skipped ahead.
                    inBox={kind === 'project'}
                    noMove={kind !== 'project'}
                    project={projectTag(card, cards)}
                    fill={span > 1}
                    body={
                      lines && (
                        <ProjectLines
                          lines={lines}
                          overflowing={lines.length > projectCapacity[2]}
                          onTick={(row, checked) => void tickSubtask(card.id, row.line.id, checked)}
                          onOpen={(row) => {
                            if (row.card) open(row.card);
                          }}
                          onSchedule={(row) => {
                            if (!row.card) return;
                            dismissToast();
                            setMoving({ card: row.card, subtask: row });
                          }}
                        />
                      )
                    }
                    metrics={<CardMetricsStrip card={card} />}
                  />
                </div>
              </CardSlot>
            );
          })}
        </CardSlotGrid>
      )}
      {/* The menu's own taps and swipes don't change the day (D-200). */}
      <div
        className={styles.contents}
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
      >
        <FolderMenu
          card={moving?.card ?? null}
          kind={moving?.subtask ? 'oneTime' : 'project'}
          tabs={moving ? subtaskMenuTabs(today, settings) : []}
          mode="tap"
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
      </div>
    </div>
  );
}
