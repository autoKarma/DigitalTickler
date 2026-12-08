import { useDroppable } from '@dnd-kit/core';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import type { RoutineChoice } from '@domain/advance';
import type { Routine } from '@domain/model';
import { categorySwatch, swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import { NEW_ROUTINE_DROP_ID, ROUTINE_DROP_PREFIX } from './routineDrop';
import styles from './RoutineRail.module.css';
import { dragLabel } from '@ui/dnd/announcements';

export interface RoutineRailProps {
  routines: readonly Routine[];
  /** The routine the card is in now (the pencil), outlined. */
  current: string | null;
  /** The category the routine cards take their color from (a daily category). */
  categoryId: string;
  /** The name field of "+ New routine" is open. */
  naming: boolean;
  /** "+ New routine" was dropped on or tapped (the editor checks the title first). */
  onStartNew: () => void;
  onCancelNew: () => void;
  /** Files the card in a routine, a new routine by name, or (null) out of its routine. */
  onFile: (choice: RoutineChoice) => void;
  disabled?: boolean;
}

/**
 * The routines beside a daily card (part 5.1, WL 7.7.1.4): drop the card on one, or tap it,
 * to add the card to it; or on "+ New routine" to start one. Where the tab rail sits for
 * other types (D-105).
 */
export function RoutineRail({
  routines,
  current,
  categoryId,
  naming,
  onStartNew,
  onCancelNew,
  onFile,
  disabled = false,
}: RoutineRailProps) {
  const theme = useTheme();
  const style = swatchVars(categorySwatch(theme, categoryId));
  const headingId = useId();
  return (
    <div className={styles.rail} role="group" aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        Routines
      </h2>
      {routines.map((routine) => (
        <RoutineTile
          key={routine.id}
          routine={routine}
          current={routine.id === current}
          disabled={disabled}
          style={style}
          onFile={onFile}
        />
      ))}
      <NewRoutine
        naming={naming}
        disabled={disabled}
        onStart={onStartNew}
        onCancel={onCancelNew}
        onFile={(newName) => {
          onFile({ newName });
        }}
      />
      {current !== null && (
        <button
          type="button"
          className={styles.leave}
          disabled={disabled}
          onClick={() => {
            onFile(null);
          }}
        >
          Not in a routine
        </button>
      )}
    </div>
  );
}

function cardCount(n: number) {
  return `${String(n)} card${n === 1 ? '' : 's'}`;
}

function RoutineTile({
  routine,
  current,
  disabled,
  style,
  onFile,
}: {
  routine: Routine;
  current: boolean;
  disabled: boolean;
  style: CSSProperties;
  onFile: (choice: RoutineChoice) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${ROUTINE_DROP_PREFIX}${routine.id}`,
    data: dragLabel(routine.name),
  });
  const stack = Math.min(routine.cardIds.length, 3);
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={styles.routine}
      style={{ ...style, '--stack': String(Math.max(stack - 1, 0)) } as CSSProperties}
      data-over={isOver || undefined}
      data-routine={routine.id}
      aria-current={current || undefined}
      aria-label={
        current
          ? `In ${routine.name}, ${cardCount(routine.cardIds.length)}`
          : `Add to ${routine.name}, ${cardCount(routine.cardIds.length)}`
      }
      disabled={disabled}
      onClick={() => {
        onFile({ routineId: routine.id });
      }}
    >
      <span className={styles.name}>{routine.name}</span>
      <span className={styles.count} aria-hidden="true">
        {cardCount(routine.cardIds.length)}
      </span>
    </button>
  );
}

function NewRoutine({
  naming,
  disabled,
  onStart,
  onCancel,
  onFile,
}: {
  naming: boolean;
  disabled: boolean;
  onStart: () => void;
  onCancel: () => void;
  onFile: (name: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: NEW_ROUTINE_DROP_ID,
    disabled: naming,
    data: dragLabel('New routine'),
  });
  if (naming) return <NameForm disabled={disabled} onCancel={onCancel} onFile={onFile} />;
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={styles.new}
      data-over={isOver || undefined}
      disabled={disabled}
      onClick={onStart}
    >
      + New routine
    </button>
  );
}

/** Asks for the new routine's name; Enter or Add files the card there, Escape cancels. */
function NameForm({
  disabled,
  onCancel,
  onFile,
}: {
  disabled: boolean;
  onCancel: () => void;
  onFile: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const input = field.current;
    input?.focus();
    // jsdom has no scrollIntoView.
    if (input && 'scrollIntoView' in input) {
      input.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, []);

  return (
    <form
      className={styles.naming}
      onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() !== '') onFile(name);
      }}
    >
      <input
        ref={field}
        className={styles.field}
        value={name}
        aria-label="New routine name"
        placeholder="Name, e.g. Morning"
        enterKeyHint="done"
        maxLength={60}
        disabled={disabled}
        onChange={(event) => {
          setName(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onCancel();
          }
        }}
      />
      <div className={styles.actions}>
        <button type="submit" className={styles.add} disabled={disabled || name.trim() === ''}>
          Add
        </button>
        <button type="button" className={styles.cancel} disabled={disabled} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
