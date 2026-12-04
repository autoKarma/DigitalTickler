/**
 * Building routines (WL 7.7.1.4–6; part 5.1): a daily card is dropped on a routine, or on
 * "+ New routine", and is filed there at once. Membership is stored both ways (D-051): the
 * routine's `cardIds` keeps the order, the card's `routineId` says which routine it's in.
 */
import {
  createCard,
  createRoutine,
  type Card,
  type CardKind,
  type FinishProblemCode,
  type LocalDate,
  type ModelContext,
  type Problem,
  type Routine,
} from '../model';
import { timestamp } from '../model/ids';
import { problem } from '../model/problem';
import type { TabSettings } from '../tabs';
import { fileNewCard, saveCardEdits } from './fileNew';

/** Where a daily card goes: an existing routine, a new one by name, or no routine (null). */
export type RoutineChoice = { routineId: string } | { newName: string } | null;

export type RoutineFileProblemCode = FinishProblemCode | 'routineNameRequired';

/** What putting a card in a routine (or taking it out) changes. */
export interface RoutineMove {
  /** The card, with its `routineId` set. */
  card: Card;
  /** The routine it's in now (null for none). */
  routine: Routine | null;
  /** The routine it left, without it (null if it didn't leave one, or that one is removed). */
  left: Routine | null;
  /** Routines to save. */
  save: Routine[];
  /** Routines to delete: the one it left, once it has no cards. */
  remove: Routine[];
}

export type RoutineFileResult =
  | { ok: true; card: Card; move: RoutineMove }
  | { ok: false; problems: Problem<RoutineFileProblemCode>[] };

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The routine with this name, ignoring case and spaces around it. */
export function routineNamed(routines: readonly Routine[], name: string): Routine | undefined {
  return routines.find((r) => sameName(r.name, name));
}

/**
 * Puts the card at the end of a routine, or takes it out of its routine (null). A new name
 * that matches a routine joins that routine. A routine left with no cards is removed.
 */
export function moveToRoutine(
  card: Card,
  choice: RoutineChoice,
  routines: readonly Routine[],
  ctx: ModelContext,
): RoutineMove {
  const now = timestamp(ctx.clock);
  let target: Routine | null = null;
  let created = false;
  if (choice !== null && 'routineId' in choice) {
    target = routines.find((r) => r.id === choice.routineId) ?? null;
    if (!target) throw new Error(`No routine ${choice.routineId}`);
  } else if (choice !== null) {
    target = routineNamed(routines, choice.newName) ?? null;
    if (!target) {
      target = createRoutine({ name: choice.newName }, ctx);
      created = true;
    }
  }

  const current = routines.find((r) => r.id === card.routineId) ?? null;
  if (target?.id === card.routineId || (target === null && current === null)) {
    // The card stays in the routine it's in (or stays out of routines).
    const stay = { ...card, routineId: target?.id ?? null };
    return { card: stay, routine: target, left: null, save: [], remove: [] };
  }

  const save: Routine[] = [];
  const remove: Routine[] = [];
  let left: Routine | null = null;
  if (current) {
    const rest = current.cardIds.filter((id) => id !== card.id);
    if (rest.length === 0) remove.push(current);
    else save.push((left = { ...current, cardIds: rest, updatedAt: now }));
  }
  let routine: Routine | null = null;
  if (target) {
    routine = created
      ? { ...target, cardIds: [card.id] }
      : {
          ...target,
          cardIds: [...target.cardIds.filter((id) => id !== card.id), card.id],
          updatedAt: now,
        };
    save.push(routine);
  }
  return { card: { ...card, routineId: routine?.id ?? null }, routine, left, save, remove };
}

function nameProblems(choice: RoutineChoice): Problem<RoutineFileProblemCode>[] {
  return choice !== null && 'newName' in choice && choice.newName.trim() === ''
    ? [problem('routineNameRequired', 'routine')]
    : [];
}

function requireDaily(kind: CardKind) {
  if (kind !== 'daily') throw new Error(`Only daily cards go in routines, not ${kind}`);
}

/**
 * Dropping a card being written on a routine (or on "+ New routine"): it is filed as a
 * daily card and joins the routine at once. It needs a title, and a new routine a name.
 */
export function fileNewCardInRoutine(
  card: Card,
  kind: CardKind,
  choice: NonNullable<RoutineChoice>,
  routines: readonly Routine[],
  today: LocalDate,
  settings: TabSettings,
  ctx: ModelContext,
): RoutineFileResult {
  requireDaily(kind);
  const filed = fileNewCard(card, kind, today, settings, ctx);
  const problems = [...(filed.ok ? [] : filed.problems), ...nameProblems(choice)];
  if (!filed.ok || problems.length > 0) return { ok: false, problems };
  const move = moveToRoutine(filed.card, choice, routines, ctx);
  return { ok: true, card: move.card, move };
}

/**
 * Saving a finished card (the pencil), and choosing its routine: 'keep' leaves it where it
 * is. A card that is no longer daily leaves its routine.
 */
export function saveCardEditsInRoutine(
  before: Card,
  after: Card,
  kind: CardKind,
  choice: RoutineChoice | 'keep',
  routines: readonly Routine[],
  today: LocalDate,
  settings: TabSettings,
  ctx: ModelContext,
): RoutineFileResult {
  if (kind !== 'daily' && choice !== null && choice !== 'keep') requireDaily(kind);
  const wanted: RoutineChoice =
    kind !== 'daily'
      ? null
      : choice === 'keep'
        ? routines.some((r) => r.id === before.routineId) && before.routineId !== null
          ? { routineId: before.routineId }
          : null
        : choice;
  const saved = saveCardEdits(before, after, kind, today, settings, ctx);
  const problems = [...(saved.ok ? [] : saved.problems), ...nameProblems(wanted)];
  if (!saved.ok || problems.length > 0) return { ok: false, problems };
  const move = moveToRoutine(saved.card, wanted, routines, ctx);
  return { ok: true, card: move.card, move };
}

export type RenameResult =
  | { ok: true; routine: Routine }
  | { ok: false; problem: 'routineNameRequired' | 'routineNameTaken' };

/** Renames a routine (part 5.2b). Two routines can't share a name (D-109). */
export function renameRoutine(
  routine: Routine,
  name: string,
  routines: readonly Routine[],
  ctx: Pick<ModelContext, 'clock'>,
): RenameResult {
  const trimmed = name.trim();
  if (trimmed === '') return { ok: false, problem: 'routineNameRequired' };
  if (routines.some((r) => r.id !== routine.id && sameName(r.name, trimmed))) {
    return { ok: false, problem: 'routineNameTaken' };
  }
  return { ok: true, routine: { ...routine, name: trimmed, updatedAt: timestamp(ctx.clock) } };
}

/** Moves one item of a routine to `index` (kept inside the list); the same routine if nothing moves. */
export function moveItem(
  routine: Routine,
  cardId: string,
  index: number,
  ctx: Pick<ModelContext, 'clock'>,
): Routine {
  const from = routine.cardIds.indexOf(cardId);
  if (from < 0) return routine;
  const to = Math.min(Math.max(index, 0), routine.cardIds.length - 1);
  if (to === from) return routine;
  const rest = routine.cardIds.filter((id) => id !== cardId);
  return {
    ...routine,
    cardIds: [...rest.slice(0, to), cardId, ...rest.slice(to)],
    updatedAt: timestamp(ctx.clock),
  };
}

/**
 * "+ Add item" on the routine screen (part 5.2b, D-107): a new daily card with this title,
 * filed and added at the end of the routine.
 */
export function addItemToRoutine(
  title: string,
  routine: Routine,
  categoryId: string,
  routines: readonly Routine[],
  today: LocalDate,
  settings: TabSettings,
  ctx: ModelContext,
): RoutineFileResult {
  const card = createCard({ categoryId, title }, ctx);
  return fileNewCardInRoutine(
    card,
    'daily',
    { routineId: routine.id },
    routines,
    today,
    settings,
    ctx,
  );
}
