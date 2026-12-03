import {
  DndContext,
  DragOverlay,
  pointerWithin,
  useDraggable,
  type DragEndEvent,
} from '@dnd-kit/core';
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import type { FileTarget } from '@domain/advance';
import { isLocalDate, type Card, type LocalDate, type Settings } from '@domain/model';
import { addDays, tabLayout } from '@domain/tabs';
import { CARD_DRAG_ID, centreUnderPointer, useCardSensors } from '@features/cardEditor/dragToTab';
import { TabRail } from '@features/cardEditor/TabRail';
import { Button } from '@ui/Button/Button';
import { GripIcon } from '@ui/icons/icons';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import styles from './Today.module.css';

export interface ReschedulePanelProps {
  card: Card;
  today: LocalDate;
  settings: Pick<Settings, 'mode' | 'weekStartsOn' | 'showMonthTabs'>;
  /** Skips the card and files it there (D-081). */
  onFile: (target: FileTarget) => void;
  /** Closes the panel without skipping; the card goes back on the table. */
  onCancel: () => void;
}

/**
 * Skipping a one-time card (WL 8.7, D-081): it leaves the table and is filed somewhere
 * later straight away, by dropping it on a tab, tapping a tab or picking a date.
 */
export function ReschedulePanel({ card, today, settings, onFile, onCancel }: ReschedulePanelProps) {
  const headingId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const [date, setDate] = useState('');
  const [dragging, setDragging] = useState(false);
  const sensors = useCardSensors();
  const tomorrow = addDays(today, 1);
  const tabs = useMemo(() => {
    const layout = tabLayout(today, settings);
    const todayTab = layout.tabFor(today);
    return [...layout.tabs]
      .filter((t) => t.id !== 'archive' && t.id !== todayTab)
      .sort((a, b) => a.order - b.order);
  }, [today, settings]);

  useEffect(() => {
    dialog.current?.focus();
  }, []);
  // Escape closes the panel without skipping.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [onCancel]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isLocalDate(date) && date > today) onFile({ date });
  };
  const dragEnd = ({ over }: DragEndEvent) => {
    setDragging(false);
    if (over) onFile({ tabId: String(over.id) });
  };

  return (
    <div className={styles.backdrop}>
      <div
        ref={dialog}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        tabIndex={-1}
      >
        <h2 id={headingId} className={styles.dialogTitle}>
          Skip “{card.title}” to…
        </h2>
        <p className={styles.dialogHint}>Drop it on a tab, tap a tab, or pick a date.</p>
        <DndContext
          sensors={sensors}
          collisionDetection={pointerWithin}
          onDragStart={() => {
            setDragging(true);
          }}
          onDragCancel={() => {
            setDragging(false);
          }}
          onDragEnd={dragEnd}
        >
          <DraggableMini card={card} />
          <TabRail
            tabs={tabs}
            current={null}
            wrap
            onFile={(tabId) => {
              onFile({ tabId });
            }}
          />
          <DragOverlay dropAnimation={null} modifiers={[centreUnderPointer]}>
            {dragging && (
              <div className={styles.dragOverlay}>
                <MiniCard categoryId={card.categoryId} title={card.title} width={120} />
              </div>
            )}
          </DragOverlay>
        </DndContext>
        <form className={styles.dateRow} onSubmit={submit}>
          <label className={styles.dateField}>
            <span>Date</span>
            <input
              type="date"
              min={tomorrow}
              value={date}
              onChange={(event) => {
                setDate(event.target.value);
              }}
            />
          </label>
          <Button type="submit" variant="primary" disabled={!isLocalDate(date) || date <= today}>
            File
          </Button>
        </form>
        <Button variant="quiet" onClick={onCancel}>
          Keep it for today
        </Button>
      </div>
    </div>
  );
}

function DraggableMini({ card }: { card: Card }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: CARD_DRAG_ID });
  return (
    <div
      ref={setNodeRef}
      className={styles.dragSource}
      data-dragging={isDragging || undefined}
      {...listeners}
    >
      <MiniCard categoryId={card.categoryId} title={card.title} width={140} />
      <span className={styles.grip} aria-hidden="true">
        <GripIcon size={16} />
        Drag to a tab
      </span>
    </div>
  );
}
