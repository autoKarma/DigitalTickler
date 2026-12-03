import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useSensor,
  useSensors,
  pointerWithin,
  type DragEndEvent,
  type Modifier,
} from '@dnd-kit/core';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
} from 'react';
import { filingPreview } from '@domain/advance';
import {
  editableDetails,
  kindOf,
  toggleChecklist,
  type Card,
  type Category,
  type CategoryId,
  type DetailBlock,
  type DetailsEdit,
  type FinishProblemCode,
  type IdGenerator,
  type LocalDate,
  type Problem,
  type Settings,
  type TabId,
} from '@domain/model';
import { tabsForMode } from '@domain/tabs';
import { Button } from '@ui/Button/Button';
import { ChecklistIcon, GripIcon, TrashIcon } from '@ui/icons/icons';
import { IndexCard } from '@ui/IndexCard/IndexCard';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { autosize } from '@ui/keyboard/autosize';
import { useKeyboardInset } from '@ui/keyboard/useKeyboardInset';
import { DetailsEditor, type FocusRequest } from './DetailsEditor';
import { DatePicker } from './DatePicker';
import { FILE_PROBLEM_TEXT } from './messages';
import { RecurrencePicker } from './RecurrencePicker';
import { TabRail } from './TabRail';
import { TypePicker } from './TypePicker';
import styles from './CardEditor.module.css';

type Missing = Problem<FinishProblemCode>[] | null;

export interface CardEditorProps {
  card: Card;
  categories: readonly Category[];
  newId: IdGenerator;
  /** Writing a new card (File, Discard) or changing a finished one (Save, Delete). */
  mode?: 'new' | 'edit';
  today: LocalDate;
  settings: Pick<Settings, 'mode' | 'weekStartsOn' | 'showMonthTabs'>;
  onChange: (card: Card) => void;
  /** Presses File (or Save); resolves to what is still missing, or null when it was filed. */
  onFile: () => Promise<Missing>;
  /** Drops the card on a tab, or taps the tab: files it there at once (D-078). */
  onFileIn: (tabId: TabId) => Promise<Missing>;
  /** Discards the card being written, or deletes a finished card. */
  onDelete: () => void;
}

/** Text fields and buttons keep their own taps and clicks; a drag starts anywhere else. */
function startsDrag(target: EventTarget | null): boolean {
  return !(
    target instanceof Element &&
    target.closest('textarea, input, select, button, a, label, [contenteditable]') !== null
  );
}

class CardMouseSensor extends MouseSensor {
  static override activators = [
    {
      eventName: 'onMouseDown' as const,
      handler: ({ nativeEvent }: ReactMouseEvent) =>
        nativeEvent.button === 0 && startsDrag(nativeEvent.target),
    },
  ];
}

class CardTouchSensor extends TouchSensor {
  static override activators = [
    {
      eventName: 'onTouchStart' as const,
      handler: ({ nativeEvent }: ReactTouchEvent) => startsDrag(nativeEvent.target),
    },
  ];
}

const CARD_DRAG_ID = 'card';

/** Where the drag started, in viewport coordinates. */
function startPoint(event: Event | null): { x: number; y: number } | null {
  if (event instanceof MouseEvent) return { x: event.clientX, y: event.clientY };
  if (typeof TouchEvent !== 'undefined' && event instanceof TouchEvent) {
    const touch = event.touches[0] ?? event.changedTouches[0];
    return touch ? { x: touch.clientX, y: touch.clientY } : null;
  }
  return null;
}

/** Keeps the little card centred under the finger or pointer while it is carried. */
const centreUnderPointer: Modifier = ({
  activatorEvent,
  activeNodeRect,
  overlayNodeRect,
  transform,
}) => {
  const start = startPoint(activatorEvent);
  if (!start || !activeNodeRect || !overlayNodeRect) return transform;
  return {
    ...transform,
    x: transform.x + start.x - activeNodeRect.left - overlayNodeRect.width / 2,
    y: transform.y + start.y - activeNodeRect.top - overlayNodeRect.height / 2,
  };
};

/** The card, as something to pick up and drop on a tab. */
function DraggableCard({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: CARD_DRAG_ID,
    disabled: !enabled,
  });
  return (
    <div
      ref={setNodeRef}
      className={styles.draggable}
      data-dragging={isDragging || undefined}
      {...(enabled ? listeners : {})}
    >
      {children}
      {enabled && (
        <div className={styles.grip} aria-hidden="true">
          <GripIcon size={18} />
          Drag the card to a tab
        </div>
      )}
    </div>
  );
}

/**
 * Writing a card (WL 7.3–7.7): title, details and type. Tab moves from the title through
 * the details to File; the File bar stays above an on-screen keyboard.
 */
export function CardEditor({
  card,
  categories,
  newId,
  mode = 'new',
  today,
  settings,
  onChange,
  onFile,
  onFileIn,
  onDelete,
}: CardEditorProps) {
  const keyboard = useKeyboardInset();
  const title = useRef<HTMLTextAreaElement | null>(null);
  const [problems, setProblems] = useState<Problem<FinishProblemCode>[]>([]);
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const [currentLine, setCurrentLine] = useState<string | null>(null);
  const [filing, setFiling] = useState(false);
  const seq = useRef(0);

  // A new card opens ready to type its title.
  useEffect(() => {
    if (mode === 'new') title.current?.focus();
  }, [mode]);

  const kind = kindOf(card.categoryId, categories) ?? 'oneTime';
  const filable = kind === 'oneTime' || kind === 'idea' || kind === 'project';
  const tabs = useMemo(
    () =>
      tabsForMode(settings)
        .filter((t) => t.id !== 'archive')
        .sort((a, b) => a.order - b.order),
    [settings],
  );
  const previewId = filingPreview(card, kind, today, settings);
  const preview = tabs.find((t) => t.id === previewId);
  const [dragging, setDragging] = useState(false);
  const sensors = useSensors(
    useSensor(CardMouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(CardTouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
  );

  const blocks = useMemo(() => editableDetails(card.details, { newId }), [card.details, newId]);
  const category = categories.find((c) => c.id === card.categoryId);

  const update = (changes: Partial<Card>) => {
    setProblems([]);
    onChange({ ...card, ...changes });
  };
  const edit = ({ blocks: details, focus: caret }: DetailsEdit) => {
    update({ details });
    setFocus({ ...caret, seq: ++seq.current });
  };
  const setDetails = (details: DetailBlock[]) => {
    update({ details });
  };

  const toggle = () => {
    const id = currentLine ?? blocks.at(-1)?.id;
    if (id !== undefined) edit(toggleChecklist(blocks, id));
  };

  const file = async (into?: TabId) => {
    setFiling(true);
    try {
      const missing = await (into === undefined ? onFile() : onFileIn(into));
      setProblems(missing ?? []);
      if (missing === null || missing.some((p) => p.code === 'titleRequired')) {
        title.current?.focus();
      }
    } finally {
      setFiling(false);
    }
  };

  const dragEnd = ({ over }: DragEndEvent) => {
    setDragging(false);
    if (over) void file(String(over.id));
  };

  return (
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
      <div className={styles.editor} data-mode={mode}>
        <div className={styles.cardArea}>
          <DraggableCard enabled={filable && !filing}>
            <IndexCard
              categoryId={card.categoryId}
              categoryLabel={category?.name ?? ''}
              title={card.title}
              headingLevel={2}
              scrollNotes
              titleField={
                <textarea
                  ref={(element) => {
                    title.current = element;
                    autosize(element);
                  }}
                  className={styles.title}
                  rows={1}
                  value={card.title}
                  placeholder="Title"
                  aria-label="Title"
                  aria-required="true"
                  aria-invalid={problems.some((p) => p.code === 'titleRequired') || undefined}
                  enterKeyHint="next"
                  onChange={(event) => {
                    autosize(event.target);
                    update({ title: event.target.value.replace(/\n/g, ' ') });
                  }}
                  onKeyDown={(event) => {
                    // Enter moves on to the details (a title is one line).
                    if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      const first = blocks[0];
                      if (first)
                        setFocus({ id: first.id, caret: first.text.length, seq: ++seq.current });
                    }
                  }}
                />
              }
            >
              <DetailsEditor
                blocks={blocks}
                newId={newId}
                focus={focus}
                onEdit={edit}
                onChecked={setDetails}
                onCurrentLine={setCurrentLine}
              />
            </IndexCard>
          </DraggableCard>
          {problems.length > 0 && (
            <ul className={styles.problems} role="alert">
              {problems.map((p) => (
                <li key={p.code}>{FILE_PROBLEM_TEXT[p.code]}</li>
              ))}
            </ul>
          )}
        </div>

        {/* File comes right after the details for Tab (D-073); the grid places it. */}
        <div
          className={styles.bar}
          style={{ '--keyboard-inset': `${String(keyboard)}px` } as CSSProperties}
        >
          <Button
            variant="primary"
            className={styles.file}
            onClick={() => void file()}
            disabled={filing}
          >
            {mode === 'new' ? 'File' : 'Save'}
          </Button>
          <Button
            variant="quiet"
            className={styles.delete}
            icon={<TrashIcon />}
            aria-label={mode === 'new' ? 'Discard card' : 'Delete card'}
            title={mode === 'new' ? 'Discard card' : 'Delete card'}
            onClick={onDelete}
            disabled={filing}
          />
          <Button
            className={styles.checklist}
            icon={<ChecklistIcon />}
            aria-pressed={blocks.find((b) => b.id === currentLine)?.type === 'checklist'}
            // Keep the caret (and the phone keyboard) in the details line.
            onPointerDown={(event) => {
              event.preventDefault();
            }}
            onClick={toggle}
          >
            Checklist
          </Button>
        </div>

        <div className={styles.filing}>
          {filable && (
            <DatePicker
              kind={kind}
              date={card.dueDate}
              tabId={card.tabId}
              preview={preview}
              today={today}
              onChange={(dueDate) => {
                update({ dueDate, tabId: dueDate === null ? card.tabId : null });
              }}
            />
          )}
          {kind === 'recurring' && (
            <RecurrencePicker
              rule={card.recurrence}
              today={today}
              weekStart={settings.weekStartsOn}
              onChange={(recurrence) => {
                update({ recurrence });
              }}
            />
          )}
        </div>

        {filable && (
          <div className={styles.rail}>
            <TabRail
              tabs={tabs}
              current={previewId}
              disabled={filing}
              onFile={(tabId) => void file(tabId)}
            />
          </div>
        )}

        <TypePicker
          categories={categories}
          value={card.categoryId}
          onChange={(categoryId: CategoryId) => {
            update({ categoryId });
          }}
        />
      </div>
      <DragOverlay dropAnimation={null} modifiers={[centreUnderPointer]}>
        {dragging && (
          <div className={styles.overlay}>
            <MiniCard
              categoryId={card.categoryId}
              title={card.title.trim() || 'New card'}
              width={120}
            />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
