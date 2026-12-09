import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useCallback, useMemo, useState } from 'react';
import { hrefForZone, useHash, zoneReviewIdFromHash } from '@app/router';
import { subtaskMenuTabs, type FileTarget } from '@domain/advance';
import {
  NOTHING_LATER,
  REVIEW_SECTIONS,
  sectionOf,
  sectionStart,
  type ReviewSectionId,
  type SectionLater,
  type ZoneCardDraft,
} from '@domain/zones';
import { centreUnderPointer, useCardSensors } from '@features/cardEditor/dragToTab';
import { Draggable } from '@features/today/Draggable';
import { FolderMenu } from '@features/today/FolderMenu';
import { useDragClickGuard } from '@features/today/useDragClickGuard';
import { useAppStore } from '@state/index';
import { Button } from '@ui/Button/Button';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { Page } from '@ui/Page/Page';
import todayStyles from '@features/today/Today.module.css';
import {
  SECTION_LABELS,
  fileButtonLabel,
  filedMessage,
  sectionHint,
  targetLabel,
} from './reviewWording';
import styles from './ZoneReview.module.css';
import { dropAnnouncements } from '@ui/dnd/announcements';

const TILE_WIDTH = 132;

interface Moving {
  draft: ZoneCardDraft;
  mode: 'drag' | 'tap';
}

/**
 * The cards "Create cards" made for a zone, before they are filed (part 8.3, D-164; WL
 * 7.11.6). They are shown in sections by where they will start (Today, This week, This
 * month), each with a switch to Tomorrow / Next week / Next month. Hold a card to drag it to
 * a folder sliding out from the right, or tap it to choose one. File puts every card in the
 * box; leaving makes none.
 */
export default function ZoneReviewPage() {
  const hash = useHash();
  const zoneId = zoneReviewIdFromHash(hash) ?? '';
  const zone = useAppStore((s) => s.zones.find((z) => z.id === zoneId));
  const draftZoneCards = useAppStore((s) => s.draftZoneCards);
  // The drafts are made once, when the page opens; nothing is saved until File.
  const [drafts] = useState(() => draftZoneCards(zoneId));

  if (!zone) {
    return (
      <Page title="Zone not found" back={{ href: '#/zones', label: 'Zones' }}>
        <p>This zone was deleted.</p>
      </Page>
    );
  }
  const back = { href: hrefForZone(zone.id), label: zone.name };
  if (drafts.length === 0) {
    return (
      <Page title="New cards" back={back}>
        <p className={styles.intro}>Every task in “{zone.name}” has a card already.</p>
      </Page>
    );
  }
  return <Review zoneId={zone.id} zoneName={zone.name} drafts={drafts} back={back} />;
}

function Review({
  zoneId,
  zoneName,
  drafts,
  back,
}: {
  zoneId: string;
  zoneName: string;
  drafts: readonly ZoneCardDraft[];
  back: { href: string; label: string };
}) {
  const today = useAppStore((s) => s.today);
  const settings = useAppStore((s) => s.settings);
  const fileZoneCards = useAppStore((s) => s.fileZoneCards);
  const undoFileZoneCards = useAppStore((s) => s.undoFileZoneCards);
  const showToast = useAppStore((s) => s.showToast);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const [later, setLater] = useState<SectionLater>(NOTHING_LATER);
  const [moved, setMoved] = useState<ReadonlyMap<string, FileTarget>>(new Map());
  const [moving, setMoving] = useState<Moving | null>(null);
  const [filing, setFiling] = useState(false);
  const sensors = useCardSensors();
  const { justDragged, dragEnded } = useDragClickGuard();
  // Today first, then every later folder; Someday pinned at the bottom; no Archive.
  const tabs = useMemo(() => subtaskMenuTabs(today, settings), [today, settings]);

  const inSection = (section: ReviewSectionId) =>
    drafts.filter((d) => !moved.has(d.taskId) && sectionOf(d.frequency) === section);
  const putAway = drafts.filter((d) => moved.has(d.taskId));

  const put = (draft: ZoneCardDraft, target: FileTarget | null) => {
    const next = new Map(moved);
    if (target) next.set(draft.taskId, target);
    else next.delete(draft.taskId);
    setMoved(next);
  };

  const closeMenu = useCallback(() => {
    setMoving(null);
  }, []);

  const open = (draft: ZoneCardDraft) => {
    if (justDragged.current) return;
    dismissToast();
    setMoving({ draft, mode: 'tap' });
  };

  const dragStart = ({ active }: DragStartEvent) => {
    const draft = drafts.find((d) => d.taskId === String(active.id));
    dismissToast();
    if (draft) setMoving({ draft, mode: 'drag' });
  };

  const dragEnd = ({ over }: DragEndEvent) => {
    dragEnded();
    if (moving && over) put(moving.draft, { tabId: String(over.id) });
    setMoving(null);
  };

  const file = async () => {
    if (filing) return;
    setFiling(true);
    const filed = await fileZoneCards(zoneId, drafts, { later, moved });
    window.location.hash = hrefForZone(zoneId);
    if (filed) {
      showToast({
        message: filedMessage(filed.cardIds.length, zoneName),
        actionLabel: 'Undo',
        onAction: () => void undoFileZoneCards(filed),
      });
    }
  };

  const tile = (draft: ZoneCardDraft, caption?: string) => (
    <li key={draft.taskId} className={styles.tile}>
      <Draggable id={draft.taskId} label={draft.card.title}>
        <button
          type="button"
          className={styles.tileButton}
          data-drag-handle
          aria-label={
            caption === undefined
              ? `“${draft.card.title}”: choose a folder`
              : `“${draft.card.title}”, in ${caption}: choose a folder`
          }
          onClick={() => {
            open(draft);
          }}
        >
          <MiniCard
            categoryId={draft.card.categoryId}
            tabId={draft.card.tabId}
            color={draft.card.color}
            title={draft.card.title}
            width={TILE_WIDTH}
          />
        </button>
      </Draggable>
      {caption !== undefined && (
        <span className={styles.caption} aria-hidden="true">
          → {caption}
        </span>
      )}
    </li>
  );

  const movingSection =
    moving && moved.has(moving.draft.taskId) && sectionOf(moving.draft.frequency);

  return (
    <Page title={`New cards for ${zoneName}`} back={back}>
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
          Each card goes where its section says. Tap a card to choose a folder for it, or hold it
          and drag it to one.
        </p>
        <div className={styles.sections}>
          {REVIEW_SECTIONS.filter(({ id }) => inSection(id).length > 0).map(({ id }, index) => {
            const labels = SECTION_LABELS[id];
            const start = sectionStart(id, later[id], today, settings);
            const headingId = `zone-review-${id}`;
            return (
              <section
                key={id}
                className={styles.section}
                data-shade={index % 2 === 0 ? 'light' : 'dark'}
                aria-labelledby={headingId}
              >
                <div className={styles.sectionHead}>
                  <h2 id={headingId} className={styles.sectionTitle}>
                    {later[id] ? labels.later : labels.now}
                  </h2>
                  <div
                    className={styles.toggle}
                    role="group"
                    aria-label={`Start: ${labels.now} or ${labels.later}`}
                  >
                    {([false, true] as const).map((isLater) => (
                      <button
                        key={String(isLater)}
                        type="button"
                        className={styles.toggleOption}
                        aria-pressed={later[id] === isLater}
                        onClick={() => {
                          setLater({ ...later, [id]: isLater });
                        }}
                      >
                        {isLater ? labels.later : labels.now}
                      </button>
                    ))}
                  </div>
                </div>
                <p className={styles.hint}>{sectionHint(id, start, today, id === 'month')}</p>
                <ul
                  className={styles.tiles}
                  aria-label={`Cards for ${later[id] ? labels.later : labels.now}`}
                >
                  {inSection(id).map((draft) => tile(draft))}
                </ul>
              </section>
            );
          })}
          {putAway.length > 0 && (
            <section
              className={styles.section}
              data-shade={
                REVIEW_SECTIONS.filter(({ id }) => inSection(id).length > 0).length % 2 === 0
                  ? 'light'
                  : 'dark'
              }
              aria-labelledby="zone-review-moved"
            >
              <div className={styles.sectionHead}>
                <h2 id="zone-review-moved" className={styles.sectionTitle}>
                  In folders you chose
                </h2>
              </div>
              <ul className={styles.tiles} aria-label="Cards in folders you chose">
                {putAway.map((draft) => {
                  const target = moved.get(draft.taskId);
                  return tile(draft, target && targetLabel(target, tabs));
                })}
              </ul>
            </section>
          )}
        </div>
        <div className={styles.fileBar}>
          <Button variant="primary" disabled={filing} onClick={() => void file()}>
            {fileButtonLabel(drafts.length)}
          </Button>
        </div>
        <FolderMenu
          card={moving?.draft.card ?? null}
          kind={moving?.draft.frequency === 'daily' ? 'daily' : 'recurring'}
          tabs={tabs}
          mode={moving?.mode ?? 'tap'}
          today={today}
          fromBox
          title={moving ? `Start “${moving.draft.card.title}” in…` : undefined}
          onFile={(target) => {
            if (moving) put(moving.draft, target);
            setMoving(null);
          }}
          onClose={closeMenu}
          back={
            moving && movingSection
              ? {
                  label: `Back to ${
                    later[movingSection]
                      ? SECTION_LABELS[movingSection].later
                      : SECTION_LABELS[movingSection].now
                  }`,
                  onBack: () => {
                    put(moving.draft, null);
                    setMoving(null);
                  },
                }
              : undefined
          }
        />
        <DragOverlay dropAnimation={null} modifiers={[centreUnderPointer]}>
          {moving?.mode === 'drag' && (
            <div className={todayStyles.dragOverlay}>
              <MiniCard
                categoryId={moving.draft.card.categoryId}
                tabId={moving.draft.card.tabId}
                color={moving.draft.card.color}
                title={moving.draft.card.title}
                width={120}
              />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </Page>
  );
}
