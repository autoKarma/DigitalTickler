import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useCallback, useMemo, useRef, useState } from 'react';
import { hrefFor, hrefForCard } from '@app/router';
import {
  activePause,
  currentReviewDate,
  placeCard,
  pullTabs,
  skipsIfKept,
  subtaskMenuTabs,
  type FileTarget,
  type PendingReview,
} from '@domain/advance';
import { kindOf, type Card, type CardKind, type Tab, type TabId } from '@domain/model';
import { addDays, tabLayout } from '@domain/tabs';
import { centreUnderPointer, useCardSensors } from '@features/cardEditor/dragToTab';
import { formatShortDate } from '@features/cardEditor/formatShortDate';
import { HardToStartDialog } from '@features/hardToStart/HardToStartDialog';
import { Draggable } from '@features/today/Draggable';
import { FolderMenu } from '@features/today/FolderMenu';
import { pausedMoveMessage } from '@features/today/pausedLabel';
import { useDragClickGuard } from '@features/today/useDragClickGuard';
import { formatLongDate } from '@features/today/formatDate';
import { currentReview, useAppStore, type ReviewSummary } from '@state/index';
import { Button } from '@ui/Button/Button';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { CarriedCard } from '@ui/motion/CarriedCard';
import { useFileDrop } from '@ui/motion/useFileDrop';
import { Page } from '@ui/Page/Page';
import { swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import todayStyles from '@features/today/Today.module.css';
import styles from './Review.module.css';
import { dropAnnouncements } from '@ui/dnd/announcements';

const MINI_WIDTH = 120;
const back = { href: hrefFor('today'), label: 'Today' };

/**
 * The weekly review (WL 8.9; parts 9.1–9.2, D-167, D-169): the folders up for review this
 * week, each a section with its mini tab on the left (tap to fold it away), alternating
 * lighter and darker. Hold a card to drag it to a folder sliding out from the right, or tap
 * it to choose one (or to edit it). A moved card is filed at once, with Undo, and gets no
 * skip. Finish keeps the rest where they are, gives skips by the review rules, and shows
 * what happened.
 */
export default function ReviewPage() {
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const today = useAppStore((s) => s.today);
  const settings = useAppStore((s) => s.settings);
  const reviewDoneOn = useAppStore((s) => s.reviewDoneOn);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const review = useMemo(
    () => currentReview({ cards, categories, today, settings, reviewDoneOn }),
    [cards, categories, today, settings, reviewDoneOn],
  );

  if (summary) return <Summary summary={summary} />;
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
  return <Review review={review} onFinished={setSummary} />;
}

interface Moving {
  card: Card;
  kind: CardKind;
  mode: 'drag' | 'tap';
}

function Review({
  review,
  onFinished,
}: {
  review: PendingReview;
  onFinished: (summary: ReviewSummary) => void;
}) {
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const today = useAppStore((s) => s.today);
  const settings = useAppStore((s) => s.settings);
  const reviewMoves = useAppStore((s) => s.reviewMoves);
  const moveInReview = useAppStore((s) => s.moveInReview);
  const undoMoveInReview = useAppStore((s) => s.undoMoveInReview);
  const completeReview = useAppStore((s) => s.completeReview);
  const showToast = useAppStore((s) => s.showToast);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const theme = useTheme();
  const [folded, setFolded] = useState<ReadonlySet<TabId>>(new Set());
  const [moving, setMoving] = useState<Moving | null>(null);
  /** A dropped card slides into its folder, with the menu still open (11.1, D-179). */
  const filing = useFileDrop<Moving>();
  const menu = moving ?? filing.settling;
  const [finishing, setFinishing] = useState(false);
  const busy = useRef(new Set<string>());
  const sensors = useCardSensors();
  const { justDragged, dragEnded } = useDragClickGuard();

  const layout = useMemo(() => tabLayout(today, settings), [today, settings]);
  const tabFor = (id: TabId): Tab | undefined => layout.tabs.find((t) => t.id === id);
  const labelOf = (id: TabId) => tabFor(id)?.label ?? id;
  const kindFor = (card: Card): CardKind => kindOf(card.categoryId, categories) ?? 'oneTime';
  const isPaused = (card: Card) => activePause(card, today) !== null;
  /** A repeating card only moves to an earlier day (D-102), unless it's paused (D-139). */
  const pulling = (card: Card) => kindFor(card) === 'recurring' && !isPaused(card);

  const movedIds = useMemo(
    () => new Set(reviewMoves?.reviewDate === review.reviewDate ? reviewMoves.cardIds : []),
    [reviewMoves, review.reviewDate],
  );
  const sections = review.sections
    .map((section) => ({
      ...section,
      cards: section.cards.filter((card) => !movedIds.has(card.id)),
    }))
    .filter((section) => section.cards.length > 0);
  const moved = cards.filter((card) => movedIds.has(card.id) && card.status === 'active');
  const where = (card: Card) => {
    const tabId = placeCard(card, kindFor(card), today, layout);
    return tabId === null ? null : labelOf(tabId);
  };

  const closeMenu = useCallback(() => {
    setMoving(null);
  }, []);

  const move = (card: Card, target: FileTarget) => {
    if (busy.current.has(card.id)) return;
    busy.current.add(card.id);
    void (async () => {
      try {
        const change = await moveInReview(card.id, target);
        if (!change) return;
        const to = 'date' in target ? formatShortDate(target.date) : labelOf(target.tabId);
        showToast({
          message: isPaused(card)
            ? pausedMoveMessage(card.title, change.after, today, to)
            : pulling(card)
              ? `Pulled “${card.title}” → ${to}`
              : `Moved “${card.title}” → ${to}`,
          actionLabel: 'Undo',
          onAction: () => void undoMoveInReview(change),
        });
      } finally {
        busy.current.delete(card.id);
      }
    })();
  };

  const open = (card: Card) => {
    if (justDragged.current) return;
    dismissToast();
    setMoving({ card, kind: kindFor(card), mode: 'tap' });
  };

  const dragStart = ({ active }: DragStartEvent) => {
    const card = cards.find((c) => c.id === String(active.id));
    dismissToast();
    if (card) setMoving({ card, kind: kindFor(card), mode: 'drag' });
  };

  const dragEnd = ({ over }: DragEndEvent) => {
    dragEnded();
    const current = moving;
    setMoving(null);
    if (current) filing.dropped(over?.id ?? null, current);
    if (current && over) move(current.card, { tabId: String(over.id) });
  };

  const finish = async () => {
    if (finishing) return;
    setFinishing(true);
    dismissToast();
    const summary = await completeReview();
    setFinishing(false);
    if (summary) onFinished(summary);
  };

  const toggle = (tabId: TabId) => {
    const next = new Set(folded);
    if (next.has(tabId)) next.delete(tabId);
    else next.add(tabId);
    setFolded(next);
  };

  const tile = (card: Card, caption?: string) => (
    <li key={card.id} className={styles.tile}>
      <Draggable
        id={card.id}
        label={card.title}
        disabled={pulling(card) && pullTabs(card, today, settings).length === 0}
      >
        <button
          type="button"
          className={styles.tileButton}
          data-drag-handle
          aria-label={`“${card.title}”: move or edit`}
          onClick={() => {
            open(card);
          }}
        >
          <MiniCard
            categoryId={card.categoryId}
            tabId={card.tabId}
            color={card.color}
            title={card.title}
            width={MINI_WIDTH}
          />
        </button>
      </Draggable>
      {caption !== undefined && (
        <span className={styles.caption} aria-hidden="true">
          {caption}
        </span>
      )}
    </li>
  );

  const menuTabs = (card: Card): Tab[] => {
    if (pulling(card)) return pullTabs(card, today, settings);
    const current = placeCard(card, kindFor(card), today, layout);
    return subtaskMenuTabs(today, settings).filter((t) => t.id !== current);
  };

  const shade = (index: number) => (index % 2 === 0 ? 'light' : 'dark');

  return (
    <Page title="Weekly review" subtitle={formatLongDate(review.reviewDate)} back={back}>
      <DndContext
        accessibility={{ announcements: dropAnnouncements }}
        sensors={sensors}
        collisionDetection={pointerWithin}
        measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging, frequency: 100 } }}
        onDragStart={dragStart}
        onDragCancel={() => {
          dragEnded();
          setMoving(null);
        }}
        onDragEnd={dragEnd}
      >
        <p className={styles.intro}>
          Look over the cards in these folders. Tap a card to move it to another folder, or hold it
          and drag it to one. Tap a folder’s tab to fold it away.
        </p>
        <div className={styles.sections}>
          {sections.map((section, index) => {
            const label = labelOf(section.tabId);
            const tab = tabFor(section.tabId);
            const isFolded = folded.has(section.tabId);
            const bodyId = `review-body-${section.tabId}`;
            const count =
              section.cards.length === 1 ? '1 card' : `${String(section.cards.length)} cards`;
            const skipping = section.cards.filter((card) =>
              skipsIfKept(card, section, review.reviewDate),
            ).length;
            return (
              <section
                key={section.tabId}
                className={styles.section}
                data-shade={shade(index)}
                aria-label={label}
              >
                <button
                  type="button"
                  className={styles.miniTab}
                  style={tab ? swatchVars(theme.tabs[tab.colorId]) : undefined}
                  aria-expanded={!isFolded}
                  aria-controls={bodyId}
                  aria-label={`${label}, ${count}`}
                  onClick={() => {
                    toggle(section.tabId);
                  }}
                >
                  <span aria-hidden="true">{label}</span>
                </button>
                <div className={styles.sectionMain}>
                  <div className={styles.sectionHead}>
                    <h2 className={styles.sectionTitle}>{label}</h2>
                    <span className={styles.count}>{count}</span>
                  </div>
                  {!isFolded && (
                    <div id={bodyId} className={styles.sectionBody}>
                      {skipping > 0 && (
                        <p className={styles.hint}>
                          {skipping === section.cards.length
                            ? 'Cards left here get a skip.'
                            : skipping === 1
                              ? '1 card left here gets a skip.'
                              : `${String(skipping)} cards left here get a skip.`}
                        </p>
                      )}
                      <ul className={styles.cards} aria-label={`Cards in ${label}`}>
                        {section.cards.map((card) => tile(card))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>
            );
          })}
          {moved.length > 0 && (
            <section
              className={styles.section}
              data-shade={shade(sections.length)}
              aria-label="Moved this review"
            >
              <span className={styles.miniTabSpacer} aria-hidden="true" />
              <div className={styles.sectionMain}>
                <div className={styles.sectionHead}>
                  <h2 className={styles.sectionTitle}>Moved this review</h2>
                </div>
                <p className={styles.hint}>These don’t get a skip.</p>
                <ul className={styles.cards} aria-label="Cards moved this review">
                  {moved.map((card) => {
                    const folder = where(card);
                    return tile(card, folder === null ? undefined : `→ ${folder}`);
                  })}
                </ul>
              </div>
            </section>
          )}
        </div>
        <div className={styles.finishBar}>
          <Button variant="primary" disabled={finishing} onClick={() => void finish()}>
            Finish review
          </Button>
        </div>
        <FolderMenu
          card={menu?.card ?? null}
          kind={menu?.kind ?? 'oneTime'}
          tabs={menu ? menuTabs(menu.card) : []}
          pull={menu !== null && pulling(menu.card)}
          mode={menu?.mode ?? 'tap'}
          today={today}
          fromBox
          onFile={(target) => {
            const current = moving;
            setMoving(null);
            if (current) move(current.card, target);
          }}
          onClose={closeMenu}
          onEdit={
            moving?.mode === 'tap'
              ? () => {
                  const id = moving.card.id;
                  setMoving(null);
                  window.location.hash = hrefForCard(id);
                }
              : undefined
          }
        />
        <DragOverlay dropAnimation={filing.dropAnimation} modifiers={[centreUnderPointer]}>
          {moving?.mode === 'drag' && (
            <div className={todayStyles.dragOverlay}>
              <CarriedCard>
                <MiniCard
                  categoryId={moving.card.categoryId}
                  tabId={moving.card.tabId}
                  color={moving.card.color}
                  title={moving.card.title}
                  width={MINI_WIDTH}
                />
              </CarriedCard>
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </Page>
  );
}

/** What the finished review did (the user's choice: a summary, D-169). */
function Summary({ summary }: { summary: ReviewSummary }) {
  const [asking, setAsking] = useState<Card | null>(null);
  const afterSkips = useAppStore((s) => s.settings.hardToStart.afterSkips);
  const closeAsking = useCallback(() => {
    setAsking(null);
  }, []);
  const hard = new Set(summary.hardToStart.map((card) => card.id));
  const skipped = summary.skipped.length;
  const keptOnly = summary.kept - skipped;
  const parts = [
    keptOnly > 0 &&
      `${keptOnly === 1 ? '1 card stays' : `${String(keptOnly)} cards stay`} where ${keptOnly === 1 ? 'it was' : 'they were'}.`,
    summary.moved > 0 &&
      `${summary.moved === 1 ? '1 card was' : `${String(summary.moved)} cards were`} moved.`,
  ].filter((part): part is string => typeof part === 'string');
  return (
    <Page title="Weekly review" subtitle={formatLongDate(summary.reviewDate)} back={back}>
      <section className={styles.summary} aria-label="Review done">
        <h2 className={styles.summaryTitle}>Review done</h2>
        <p>
          {skipped === 0
            ? 'No card got a skip.'
            : skipped === 1
              ? '1 card got a skip:'
              : `${String(skipped)} cards got a skip:`}
        </p>
        {skipped > 0 && (
          <ul className={styles.cards} aria-label="Cards that got a skip">
            {summary.skipped.map((card) => (
              <li key={card.id} className={styles.tile}>
                <MiniCard
                  categoryId={card.categoryId}
                  tabId={card.tabId}
                  color={card.color}
                  title={card.title}
                  width={MINI_WIDTH}
                />
                {/* Its third skip since it was last done or asked about (WL 8.10, D-170). */}
                {hard.has(card.id) && (
                  <>
                    <span className={styles.caption}>Looks hard to start</span>
                    <Button
                      size="small"
                      aria-label={`Break up “${card.title}”`}
                      onClick={() => {
                        setAsking(summary.hardToStart.find((c) => c.id === card.id) ?? card);
                      }}
                    >
                      Break it up
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        {parts.length > 0 && <p className={styles.summaryNote}>{parts.join(' ')}</p>}
        <p>
          <a className={styles.summaryLink} href={hrefFor('today')}>
            Back to Today
          </a>
        </p>
      </section>
      <HardToStartDialog card={asking} afterSkips={afterSkips} onClose={closeAsking} />
    </Page>
  );
}
