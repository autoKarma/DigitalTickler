import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useId, useRef, useState, type CSSProperties } from 'react';
import { goBack, hrefFor, hrefForCard, routineIdFromHash } from '@app/router';
import type { RenameResult } from '@domain/advance';
import { DEFAULT_DAY_PART, type Card, type Routine } from '@domain/model';
import { useAppStore } from '@state/index';
import { AreaChoice } from '@ui/AreaChoice/AreaChoice';
import { Button } from '@ui/Button/Button';
import { ArrowDownIcon, ArrowUpIcon, CloseIcon, GripIcon, TrashIcon } from '@ui/icons/icons';
import { Page } from '@ui/Page/Page';
import styles from './RoutinePage.module.css';
import { dragLabel, listAnnouncements } from '@ui/dnd/announcements';

const NAME_PROBLEMS = {
  routineNameRequired: () => 'Give the routine a name.',
  routineNameTaken: (name: string) => `There’s already a routine called “${name.trim()}”.`,
};

/**
 * Managing a routine (part 5.2b, D-107, D-109), opened with the pencil on its card: rename
 * it, reorder its items (drag the handle, or Reorder for ▲ ▼), take an item out, add items
 * with "+ Add item", or delete the routine (its cards stay as daily cards).
 */
export default function RoutinePage() {
  const [id] = useState(() => routineIdFromHash(window.location.hash));
  const routine = useAppStore((s) => s.routines.find((r) => r.id === id));
  const cards = useAppStore((s) => s.cards);
  const saveRoutine = useAppStore((s) => s.saveRoutine);
  const renameRoutine = useAppStore((s) => s.renameRoutine);
  const moveRoutineItem = useAppStore((s) => s.moveRoutineItem);
  const deleteRoutine = useAppStore((s) => s.deleteRoutine);
  const addToRoutine = useAppStore((s) => s.addToRoutine);
  const removeFromRoutine = useAppStore((s) => s.removeFromRoutine);
  const showToast = useAppStore((s) => s.showToast);
  const areaChoices = useAppStore((s) => s.settings.dayPartChoices);
  const areaNames = useAppStore((s) => s.settings.dayPartNames);
  const [reordering, setReordering] = useState(false);
  const listId = useId();

  if (!routine) {
    return (
      <Page title="Routine">
        <p className={styles.missing}>
          This routine isn’t in your box any more. <a href={hrefFor('today')}>Back to Today</a>
        </p>
      </Page>
    );
  }

  const byId = new Map(cards.map((c) => [c.id, c]));
  const items = routine.cardIds
    .map((cardId) => byId.get(cardId))
    .filter((c): c is Card => c !== undefined);

  const move = (cardId: string, index: number) => {
    void moveRoutineItem(routine.id, cardId, index);
  };

  const takeOut = async (card: Card) => {
    const before = await removeFromRoutine(card.id);
    if (!before) return;
    showToast({
      message: `Took “${card.title}” out of “${before.name}”`,
      actionLabel: 'Undo',
      onAction: () => void saveRoutine(before),
    });
  };

  const remove = async () => {
    const deleted = await deleteRoutine(routine.id);
    if (!deleted) return;
    showToast({
      message: `Deleted “${deleted.name}”. Its cards stay on Today.`,
      actionLabel: 'Undo',
      onAction: () => void saveRoutine(deleted),
    });
    goBack();
  };

  return (
    <Page title="Routine">
      <div className={styles.screen}>
        <NameField
          key={routine.id}
          routine={routine}
          rename={(name) => renameRoutine(routine.id, name)}
        />
        {areaChoices && (
          <AreaChoice
            label="Time of day"
            names={areaNames}
            value={routine.dayPart ?? DEFAULT_DAY_PART}
            onChange={(part) => {
              // To the end of its new area on Today (D-186).
              void saveRoutine({ ...routine, dayPart: part, dayPlace: null });
            }}
          />
        )}

        <div className={styles.listHead}>
          <h2 id={listId} className={styles.heading}>
            Items
          </h2>
          {items.length > 1 && (
            <Button
              size="small"
              aria-pressed={reordering}
              onClick={() => {
                setReordering((on) => !on);
              }}
            >
              {reordering ? 'Done' : 'Reorder'}
            </Button>
          )}
        </div>

        <ItemList
          items={items}
          labelledBy={listId}
          reordering={reordering}
          onMove={move}
          onTakeOut={(card) => void takeOut(card)}
        />

        <AddItem
          routineName={routine.name}
          onAdd={async (title) => {
            const result = await addToRoutine(routine.id, title);
            return result.ok;
          }}
        />

        <div className={styles.footer}>
          <Button variant="danger" icon={<TrashIcon />} onClick={() => void remove()}>
            Delete routine
          </Button>
          <p className={styles.hint}>Its cards stay on Today as daily cards of their own.</p>
        </div>
      </div>
    </Page>
  );
}

/** The routine's name, saved on Enter or on leaving the field. */
function NameField({
  routine,
  rename,
}: {
  routine: Routine;
  rename: (name: string) => Promise<RenameResult | null>;
}) {
  const [name, setName] = useState(routine.name);
  const [problem, setProblem] = useState<string | null>(null);
  const problemId = useId();

  const save = async () => {
    if (name.trim() === routine.name) {
      setName(routine.name);
      setProblem(null);
      return;
    }
    const result = await rename(name);
    if (!result) return;
    if (!result.ok) {
      setProblem(NAME_PROBLEMS[result.problem](name));
      return;
    }
    setProblem(null);
    setName(result.routine.name);
  };

  return (
    <div className={styles.nameArea}>
      <label className={styles.nameLabel}>
        Name
        <input
          className={styles.name}
          value={name}
          maxLength={60}
          enterKeyHint="done"
          aria-invalid={problem !== null || undefined}
          aria-describedby={problem === null ? undefined : problemId}
          onChange={(event) => {
            setName(event.target.value);
          }}
          onBlur={() => void save()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void save();
            }
            if (event.key === 'Escape') {
              setName(routine.name);
              setProblem(null);
            }
          }}
        />
      </label>
      {problem !== null && (
        <p id={problemId} className={styles.problem} role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

function ItemList({
  items,
  labelledBy,
  reordering,
  onMove,
  onTakeOut,
}: {
  items: readonly Card[];
  labelledBy: string;
  reordering: boolean;
  onMove: (cardId: string, index: number) => void;
  onTakeOut: (card: Card) => void;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const dragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    onMove(
      String(active.id),
      items.findIndex((c) => c.id === over.id),
    );
  };
  if (items.length === 0) {
    return <p className={styles.empty}>No items yet. Add the first one below.</p>;
  }
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      accessibility={{ announcements: listAnnouncements }}
      onDragEnd={dragEnd}
    >
      <SortableContext items={items.map((c) => c.id)} strategy={verticalListSortingStrategy}>
        <ul className={styles.list} aria-labelledby={labelledBy}>
          {items.map((card, index) => (
            <Item
              key={card.id}
              card={card}
              index={index}
              last={index === items.length - 1}
              reordering={reordering}
              onMove={onMove}
              onTakeOut={onTakeOut}
            />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}

function Item({
  card,
  index,
  last,
  reordering,
  onMove,
  onTakeOut,
}: {
  card: Card;
  index: number;
  last: boolean;
  reordering: boolean;
  onMove: (cardId: string, index: number) => void;
  onTakeOut: (card: Card) => void;
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: card.id, data: dragLabel(card.title) });
  const style: CSSProperties = {
    transform: transform ? `translate3d(0, ${String(Math.round(transform.y))}px, 0)` : undefined,
    transition,
  };
  return (
    <li
      ref={setNodeRef}
      className={styles.item}
      style={style}
      data-dragging={isDragging || undefined}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className={styles.handle}
        {...attributes}
        {...listeners}
        aria-label={`Move ${card.title}`}
      >
        <GripIcon size={18} />
      </button>
      <a className={styles.title} href={hrefForCard(card.id)}>
        {card.title}
      </a>
      {reordering && (
        <>
          <button
            type="button"
            className={styles.icon}
            aria-label={`Move ${card.title} up`}
            disabled={index === 0}
            onClick={() => {
              onMove(card.id, index - 1);
            }}
          >
            <ArrowUpIcon size={18} />
          </button>
          <button
            type="button"
            className={styles.icon}
            aria-label={`Move ${card.title} down`}
            disabled={last}
            onClick={() => {
              onMove(card.id, index + 1);
            }}
          >
            <ArrowDownIcon size={18} />
          </button>
        </>
      )}
      <button
        type="button"
        className={styles.icon}
        aria-label={`Take ${card.title} out of the routine`}
        title="Take out of the routine"
        onClick={() => {
          onTakeOut(card);
        }}
      >
        <CloseIcon size={18} />
      </button>
    </li>
  );
}

/** "+ Add item": type a title, Enter; the field stays ready for the next one (D-107). */
function AddItem({
  routineName,
  onAdd,
}: {
  routineName: string;
  onAdd: (title: string) => Promise<boolean>;
}) {
  const [title, setTitle] = useState('');
  const [adding, setAdding] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const add = async () => {
    if (title.trim() === '' || adding) return;
    setAdding(true);
    try {
      if (await onAdd(title)) setTitle('');
    } finally {
      setAdding(false);
      field.current?.focus();
    }
  };
  return (
    <form
      className={styles.add}
      onSubmit={(event) => {
        event.preventDefault();
        void add();
      }}
    >
      <input
        ref={field}
        className={styles.addField}
        value={title}
        placeholder="+ Add item"
        aria-label={`Add an item to ${routineName}`}
        enterKeyHint="enter"
        maxLength={200}
        onChange={(event) => {
          setTitle(event.target.value);
        }}
      />
      <Button type="submit" size="small" disabled={title.trim() === '' || adding}>
        Add
      </Button>
    </form>
  );
}
