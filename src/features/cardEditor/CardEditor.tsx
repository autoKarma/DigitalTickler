import {
  DndContext,
  DragOverlay,
  MeasuringStrategy,
  useDraggable,
  pointerWithin,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import {
  filingPreview,
  quickFileChips,
  SUBTASK_CATEGORY,
  subtaskMenuTabs,
  subtaskTitle,
  type QuickFileChip,
  type RoutineChoice,
  type RoutineFileProblemCode,
} from '@domain/advance';
import { isFrequencyTab } from '@domain/tabs';
import {
  editableDetails,
  wholeText,
  kindOf,
  toggleChecklist,
  type Card,
  type Category,
  type DetailBlock,
  type DetailsEdit,
  type IdGenerator,
  type LocalDate,
  type Problem,
  type Routine,
  type Settings,
  type TabId,
} from '@domain/model';
import { Button } from '@ui/Button/Button';
import { ChecklistIcon, GripIcon, SelectTextIcon, TrashIcon } from '@ui/icons/icons';
import { SelectTextSheet } from './SelectTextSheet';
import { IndexCard } from '@ui/IndexCard/IndexCard';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { CarriedCard } from '@ui/motion/CarriedCard';
import { useFileDrop } from '@ui/motion/useFileDrop';
import { autosize } from '@ui/keyboard/autosize';
import { useKeyboardInset } from '@ui/keyboard/useKeyboardInset';
import { useToastLift } from '@ui/Toast/useToastLift';
import { DetailsEditor, type DetailsEditorProps, type FocusRequest } from './DetailsEditor';
import { DatePicker } from './DatePicker';
import { CARD_DRAG_ID, centreUnderPointer, useCardSensors } from './dragToTab';
import { FILE_PROBLEM_TEXT } from './messages';
import { QuickDates } from './QuickDates';
import { FrequencySchedule } from './FrequencySchedule';
import { RecurrencePicker } from './RecurrencePicker';
import { typeChange } from '@domain/cards/categories';
import { frequencyChange, typeKeyOf, typeName, typeOptions } from '@domain/cards/typeOptions';
import { RoutineRail } from './RoutineRail';
import { LINE_DRAG } from './SubtaskLineEnd';
import { routineDropTarget } from './routineDrop';
import { FolderMenu } from '@features/today/FolderMenu';
import { ColorRow } from './ColorRow';
import { TypePicker } from './TypePicker';
import styles from './CardEditor.module.css';
import { dropAnnouncements } from '@ui/dnd/announcements';
import { dragLabel } from '@ui/dnd/announcements';

type Missing = Problem<RoutineFileProblemCode>[] | null;

export interface CardEditorProps {
  card: Card;
  categories: readonly Category[];
  /** The card's zone, shown under its type (WL 7.4.2; part 8.3). */
  zone?: string | undefined;
  newId: IdGenerator;
  /** Writing a new card (File, Discard) or changing a finished one (Save, Delete). */
  mode?: 'new' | 'edit';
  today: LocalDate;
  settings: Pick<Settings, 'mode' | 'weekStartsOn' | 'showMonthTabs'>;
  onChange: (card: Card) => void;
  /** Presses File (or Save); resolves to what is still missing, or null when it was filed. */
  onFile: () => Promise<Missing>;
  /**
   * Drops the card on a slide-out folder, or taps a quick date: files it there at once,
   * with any changes the chip makes first (a type, in Daily / Weekly / Monthly, D-174).
   */
  onFileIn: (tabId: TabId, changes?: Partial<Card>) => Promise<Missing>;
  /** The routines, for a daily card (part 5.1). */
  routines?: readonly Routine[];
  /**
   * Drops a daily card on a routine, or taps it: files it there at once, or (null) takes
   * it out of its routine.
   */
  onFileInRoutine?: (choice: RoutineChoice) => Promise<Missing>;
  /** Discards the card being written, or deletes a finished card. */
  onDelete: () => void;
  /** The metrics strip of a finished card, for the bottom fifth (WL 7.5). */
  metrics?: ReactNode;
  /** The card's metrics settings, under the card when open (D-096). */
  metricsPanel?: ReactNode;
  /** The end of each checklist line: a project subtask's place and Open (D-117). */
  lineEnd?: DetailsEditorProps['lineEnd'];
  /** A project's subtask line dropped on a folder (its line end's button, 6.3b, D-121). */
  onDropLine?: (lineId: string, tabId: TabId) => void;
  /** The Time of day row, under the type row, when turned on (D-186). */
  areaChoice?: ReactNode;
}

/** The card, as something to pick up and drop on a folder or a routine. */
function DraggableCard({
  enabled,
  target,
  title,
  children,
}: {
  enabled: boolean;
  /** The card's title, for screen readers while it is carried (D-181). */
  title: string;
  target: 'tab' | 'routine';
  children: ReactNode;
}) {
  const { setNodeRef, listeners, isDragging } = useDraggable({
    id: CARD_DRAG_ID,
    disabled: !enabled,
    data: dragLabel(title),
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
          {target === 'tab' ? 'Drag the card to a folder' : 'Drag the card to a routine'}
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
  zone,
  newId,
  mode = 'new',
  today,
  settings,
  onChange,
  onFile,
  onFileIn,
  routines = [],
  onFileInRoutine,
  onDelete,
  metrics,
  metricsPanel,
  lineEnd,
  onDropLine,
  areaChoice,
}: CardEditorProps) {
  const keyboard = useKeyboardInset();
  // Toasts ("Filed …") sit above the File bar, so they never cover File (D-082).
  const bar = useRef<HTMLDivElement>(null);
  useToastLift(bar);
  const title = useRef<HTMLTextAreaElement | null>(null);
  const [problems, setProblems] = useState<Problem<RoutineFileProblemCode>[]>([]);
  /** The name field of "+ New routine" is open. */
  const [naming, setNaming] = useState(false);
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const [currentLine, setCurrentLine] = useState<string | null>(null);
  const [filing, setFiling] = useState(false);
  const seq = useRef(0);

  // A new card opens ready to type its title.
  useEffect(() => {
    if (mode === 'new') title.current?.focus();
  }, [mode]);

  const kind = kindOf(card.categoryId, categories) ?? 'oneTime';
  /** The type row: in Daily / Weekly / Monthly, Weekly and Monthly stand for Recurring (D-174). */
  const types = useMemo(() => typeOptions(categories, settings.mode), [categories, settings.mode]);
  const filable = kind === 'oneTime' || kind === 'idea' || kind === 'project';
  const routinable = kind === 'daily' && onFileInRoutine !== undefined;
  /** The folders that slide out while the card or a line is carried (7.4, D-158). */
  const tabs = useMemo(() => subtaskMenuTabs(today, settings), [today, settings]);
  const previewId = filingPreview(card, kind, today, settings);
  const preview = tabs.find((t) => t.id === previewId);
  /** What is being carried: the card, or one of its subtask lines (`LINE_DRAG`). */
  const [dragging, setDragging] = useState<string | null>(null);
  const chips = useMemo(() => quickFileChips(today, settings), [today, settings]);
  /** The Date and Repeats controls, for More… and Repeats (D-103). */
  const filingArea = useRef<HTMLDivElement>(null);
  const sensors = useCardSensors();

  const blocks = useMemo(() => editableDetails(card.details, { newId }), [card.details, newId]);
  /** The card's whole text, for Select text (D-178). */
  const text = useMemo(() => wholeText(card.title, blocks), [card.title, blocks]);
  const [selecting, setSelecting] = useState(false);
  const draggedLine =
    dragging?.startsWith(LINE_DRAG) === true
      ? blocks.find((b) => b.id === dragging.slice(LINE_DRAG.length))
      : undefined;
  const category = categories.find((c) => c.id === card.categoryId);
  /** What the slide-out folders are about: open while the card or a line is carried to a tab. */
  const carried =
    dragging === null || (!draggedLine && (!filable || dragging !== CARD_DRAG_ID))
      ? null
      : {
          line: draggedLine !== undefined,
          title: draggedLine
            ? `Schedule “${draggedLine.text.trim()}”`
            : `File “${card.title.trim() || 'New card'}” in…`,
        };
  /** A dropped card or line slides into its folder, with the menu still open (11.1, D-179). */
  const drop = useFileDrop<NonNullable<typeof carried>>();
  const menu = carried ?? drop.settling;

  const update = (changes: Partial<Card>) => {
    setProblems([]);
    onChange({ ...card, ...changes });
  };
  /** The changes picking a type makes: Weekly and Monthly also pick the tab (D-174). */
  const typeChanges = (key: string): Partial<Card> => {
    const option = types.find((o) => o.key === key);
    if (!option) return {};
    if (option.tabId !== null) return frequencyChange(card, option);
    const picked = categories.find((c) => c.id === option.categoryId);
    if (!picked) return { categoryId: option.categoryId };
    // A type with a default frequency fills in the repeat (D-153).
    return {
      ...frequencyChange(card, option),
      ...typeChange(card, picked, today, settings.weekStartsOn),
    };
  };
  const pickType = (key: string) => {
    update(typeChanges(key));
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

  const settle = async (filed: Promise<Missing>) => {
    setFiling(true);
    try {
      const missing = await filed;
      setProblems(missing ?? []);
      if (missing === null) setNaming(false);
      if (missing === null || missing.some((p) => p.code === 'titleRequired')) {
        title.current?.focus();
      }
    } finally {
      setFiling(false);
    }
  };
  const file = (into?: TabId, changes?: Partial<Card>) =>
    settle(into === undefined ? onFile() : changes ? onFileIn(into, changes) : onFileIn(into));
  /** A quick chip: files the card there; in Daily / Weekly / Monthly it also sets the type. */
  const fileWithChip = (chip: QuickFileChip) => {
    if (chip.kind === undefined) {
      void file(chip.tabId);
      return;
    }
    const key = chip.kind === 'recurring' ? `recurring:${chip.tabId}` : chip.kind;
    void file(chip.tabId, typeChanges(key));
  };
  /** The chip for where the card would go now: in Daily / Weekly / Monthly, by type too. */
  const chipPressed = (chip: QuickFileChip) => {
    if (chip.kind === undefined) return chip.tabId === previewId;
    if (chip.kind !== kind) return false;
    return chip.kind === 'daily' || chip.tabId === previewId;
  };
  /** A Weekly or Monthly card: its schedule is optional, and only names days (D-174). */
  const frequencyTab =
    settings.mode === 'broad' && kind === 'recurring' && isFrequencyTab(card.tabId)
      ? card.tabId
      : null;
  /** Daily / Weekly / Monthly: the chips set the type, so every type gets them (D-174). */
  const chipsShown = filable || settings.mode === 'broad';
  const fileInRoutine = (choice: RoutineChoice) => {
    if (onFileInRoutine) void settle(onFileInRoutine(choice));
  };
  /** "+ New routine": a card needs its title before it goes in a routine (WL 7.7.1.4). */
  const startNewRoutine = () => {
    if (card.title.trim() === '') {
      setProblems([{ code: 'titleRequired', field: 'title' }]);
      title.current?.focus();
      return;
    }
    setProblems([]);
    setNaming(true);
  };

  /**
   * More… and Repeats (D-103): closes the phone keyboard and brings the Date or Repeats
   * controls into view, with focus on the first one (the date picker opens where it can).
   */
  const goToFiling = (selector: string) => {
    const field = filingArea.current?.querySelector<HTMLInputElement | HTMLSelectElement>(selector);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    if (!field) return;
    field.focus({ preventScroll: true });
    if ('scrollIntoView' in field) field.scrollIntoView({ block: 'center' });
    if (field instanceof HTMLInputElement && 'showPicker' in field) {
      try {
        field.showPicker();
      } catch {
        // Not allowed here (e.g. no user gesture): the field is focused, that will do.
      }
    }
  };

  const dragEnd = ({ active, over }: DragEndEvent) => {
    setDragging(null);
    if (carried) drop.dropped(over?.id ?? null, carried);
    if (!over) return;
    const id = String(active.id);
    if (id.startsWith(LINE_DRAG)) {
      onDropLine?.(id.slice(LINE_DRAG.length), String(over.id));
      return;
    }
    const routine = routineDropTarget(String(over.id));
    if (routine === null) void file(String(over.id));
    else if (routine === 'new') startNewRoutine();
    else fileInRoutine({ routineId: routine });
  };

  return (
    <DndContext
      accessibility={{ announcements: dropAnnouncements }}
      sensors={sensors}
      collisionDetection={pointerWithin}
      // The folders slide in after the drag starts: keep measuring where they are.
      measuring={{ droppable: { strategy: MeasuringStrategy.WhileDragging, frequency: 100 } }}
      onDragStart={({ active }: DragStartEvent) => {
        setDragging(String(active.id));
      }}
      onDragCancel={() => {
        setDragging(null);
      }}
      onDragEnd={dragEnd}
    >
      <div className={styles.editor} data-mode={mode} data-rail={routinable || undefined}>
        <div className={styles.cardArea}>
          <DraggableCard
            enabled={(filable || routinable) && !filing}
            target={filable ? 'tab' : 'routine'}
            title={card.title}
          >
            <IndexCard
              categoryId={card.categoryId}
              tabId={card.tabId}
              color={card.color}
              categoryLabel={typeName(card, categories, settings.mode) || (category?.name ?? '')}
              zone={zone}
              title={card.title}
              headingLevel={2}
              scrollNotes
              metrics={metrics}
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
                lineEnd={lineEnd}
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
          ref={bar}
          className={styles.bar}
          style={{ '--keyboard-inset': `${String(keyboard)}px` } as CSSProperties}
        >
          {/* One row, never two (13.1, D-195): File first for Tab, placed last by the CSS. */}
          <div className={styles.tools}>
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
              <span className={styles.checklistLabel}>Checklist</span>
            </Button>
            {text !== '' && (
              <Button
                variant="quiet"
                className={styles.selectText}
                icon={<SelectTextIcon />}
                aria-label="Select text"
                title="Select text"
                onClick={() => {
                  setSelecting(true);
                }}
              />
            )}
          </div>
          {chipsShown && (
            <QuickDates
              chips={chips}
              pressed={chipPressed}
              disabled={filing}
              onFile={fileWithChip}
              onMore={
                filable
                  ? () => {
                      goToFiling('[data-picker="date"] input[type="date"]');
                    }
                  : undefined
              }
            />
          )}
        </div>

        <div ref={filingArea} className={styles.filing}>
          {metricsPanel}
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
          {frequencyTab !== null && (
            <FrequencySchedule
              frequency={frequencyTab}
              rule={card.recurrence}
              today={today}
              weekStart={settings.weekStartsOn}
              onChange={(recurrence) => {
                update({ recurrence });
              }}
            />
          )}
          {kind === 'recurring' && frequencyTab === null && (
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

        {routinable && (
          <div className={styles.rail}>
            <RoutineRail
              routines={routines}
              current={mode === 'edit' ? card.routineId : null}
              categoryId={card.categoryId}
              naming={naming}
              disabled={filing}
              onStartNew={startNewRoutine}
              onCancelNew={() => {
                setNaming(false);
              }}
              onFile={fileInRoutine}
            />
          </div>
        )}

        <div className={styles.typeArea}>
          <TypePicker
            categories={categories}
            options={types}
            value={typeKeyOf(card, settings.mode)}
            onChange={(key) => {
              setNaming(false);
              pickType(key);
            }}
          />
          <ColorRow
            card={card}
            onChange={(color) => {
              update({ color });
            }}
          />
        </div>
        {areaChoice}
      </div>
      {selecting && (
        <SelectTextSheet
          text={text}
          onClose={() => {
            setSelecting(false);
          }}
        />
      )}
      {/* Carrying the card or a subtask line slides the folders out (7.4, D-134, D-158). */}
      <FolderMenu
        card={menu ? card : null}
        kind={menu?.line ? 'oneTime' : kind}
        tabs={tabs}
        mode="drag"
        today={today}
        offersToday
        title={menu?.title}
        onFile={() => undefined}
        onClose={() => undefined}
      />
      <DragOverlay dropAnimation={drop.dropAnimation} modifiers={[centreUnderPointer]}>
        {dragging !== null && (
          <div className={styles.overlay}>
            <CarriedCard>
              {draggedLine ? (
                <MiniCard
                  categoryId={SUBTASK_CATEGORY}
                  title={subtaskTitle(card.title, draggedLine.text)}
                  width={120}
                />
              ) : (
                <MiniCard
                  categoryId={card.categoryId}
                  tabId={card.tabId}
                  color={card.color}
                  title={card.title.trim() || 'New card'}
                  width={120}
                />
              )}
            </CarriedCard>
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
