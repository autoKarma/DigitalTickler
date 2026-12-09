/** Index cards (WL 7.3–7.9): the central entity. */
import type { Clock } from '../clock';
import type { CardKind, CategoryId } from './category';
import { tablePlaceValid, type DayPart } from './dayPart';
import { timestamp, type ModelContext, type Timestamp } from './ids';
import { isLocalDate, type LocalDate } from './localDate';
import { metricsOverrideProblems, type MetricsOverride } from './metrics';
import { hasDuplicates, isFilled, isHexColor, problem, type Problem } from './problem';
import { recurrenceProblems, type RecurrenceRule } from './recurrence';
import type { TabId } from './tab';

/**
 * Card lifecycle.
 * - `draft`: being written; not yet finished (WL 7.8).
 * - `active`: finished and in the box. Daily and recurring cards stay active; their
 *   completions and skips are `CompletionRecord`s.
 * - `done`: a one-time, idea or project card that was completed.
 * - `archived`: in the Archive tab (WL 5.8).
 */
export type CardStatus = 'draft' | 'active' | 'done' | 'archived';

/** A paragraph of free text in the card's details (WL 7.4.4). */
export interface TextBlock {
  id: string;
  type: 'text';
  text: string;
}

/** A checklist item in the card's details. */
export interface ChecklistItem {
  id: string;
  type: 'checklist';
  text: string;
  checked: boolean;
  /** Project cards: the one-time card made for this subtask (WL 7.7.5.4; part 6.2). */
  subtaskCardId: string | null;
}

export type DetailBlock = TextBlock | ChecklistItem;

/**
 * A time a daily or recurring card was paused (part 7.2c, D-136): from `from` up to, not
 * including, `until`, the day it is back on its schedule. `until` null: paused until the
 * user moves it to a day (in Someday). Paused days are left out of its metrics.
 */
export interface Pause {
  from: LocalDate;
  until: LocalDate | null;
}

export interface Card {
  id: string;
  /** Required to finish the card (WL 7.4.3). */
  title: string;
  categoryId: CategoryId;
  details: DetailBlock[];
  /** Where the card is filed. */
  tabId: TabId | null;
  /** A specific day, if the user chose one. */
  dueDate: LocalDate | null;
  /** Recurring cards. */
  recurrence: RecurrenceRule | null;
  /**
   * Recurring cards moved to a day before their next regular occurrence: the occurrence
   * that was skipped by the move. Done by then, that skip becomes a completion (D-091).
   */
  movedFrom: LocalDate | null;
  /**
   * Recurring cards pulled to an earlier day (D-102): the occurrence they were pulled from.
   * Done, it counts on that occurrence; skipped or left unmarked, the card goes back to it.
   */
  pulledFrom: LocalDate | null;
  /** Daily and recurring cards: the times it was paused, oldest first (D-136). */
  pauses: Pause[];
  routineId: string | null;
  zoneId: string | null;
  /** Subtask cards: the project card they belong to. */
  projectId: string | null;
  /**
   * Follow-up cards: the card this one follows up (WL "Added later" 1; D-191). May point
   * to a card that was since deleted.
   */
  followUpOf: string | null;
  /** Card-level overrides of the global metrics settings. */
  metrics: MetricsOverride | null;
  /**
   * The card's own paper color (part 7.2d, D-141), shown everywhere the card is drawn.
   * Null = its type's color.
   */
  color: string | null;
  /** The day the user last reset this card's metrics (WL 7.5; D-090). Null = never. */
  metricsResetOn: LocalDate | null;
  /** Forward-compatible for family sharing (D-003). Null = the local user. */
  ownerId: string | null;
  assigneeId: string | null;
  status: CardStatus;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  doneAt: Timestamp | null;
  /** The day the card was last put in its tab (D-062). Drives month/season bucket rules. */
  filedOn: LocalDate | null;
  /** A one-time card was skipped and waits on Today for a new tab or date (WL 8.7; D-061). */
  needsReschedule: boolean;
  /** The last weekly review in which the user left this card where it was (D-062, D-063). */
  reviewKeptOn: LocalDate | null;
  /**
   * When the "hard to start" question was last asked about this card (WL 8.10; D-170):
   * skips before it no longer count. Null = never.
   */
  nudgedAt: Timestamp | null;
  /**
   * Daily and recurring cards: their area on the Today table (morning, afternoon or
   * evening) and their place inside it, remembered until moved again (part 11.4, D-182).
   * Null: the middle area (D-150), and at the end of it. Other cards are moved for the day
   * only, on the Today table.
   */
  dayPart: DayPart | null;
  dayPlace: number | null;
}

export type CardInput = Pick<Card, 'categoryId'> &
  Partial<Omit<Card, 'id' | 'categoryId' | 'createdAt' | 'updatedAt'>>;

/** Every optional field of a new card. Also fills in fields an older copy lacks. */
function cardDefaults(): Omit<Card, 'id' | 'categoryId' | 'createdAt' | 'updatedAt'> {
  return {
    title: '',
    details: [],
    tabId: null,
    dueDate: null,
    recurrence: null,
    movedFrom: null,
    pulledFrom: null,
    pauses: [],
    routineId: null,
    zoneId: null,
    projectId: null,
    followUpOf: null,
    metrics: null,
    metricsResetOn: null,
    color: null,
    ownerId: null,
    assigneeId: null,
    status: 'draft',
    doneAt: null,
    filedOn: null,
    needsReschedule: false,
    reviewKeptOn: null,
    nudgedAt: null,
    dayPart: null,
    dayPlace: null,
  };
}

/**
 * A card copy saved outside the cards table (the Today table's Put back copies) by an
 * older version: the fields added since are filled in with the defaults the schema
 * migrations use (e.g. `pauses`, `color`). A current card comes back as it is; something
 * that isn't a card at all is null.
 */
export function upgradeCard(stored: unknown): Card | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const card = stored as Partial<Card>;
  if (typeof card.id !== 'string' || typeof card.categoryId !== 'string') return null;
  const defaults = cardDefaults();
  if (Object.keys(defaults).every((key) => key in card)) return card as Card;
  return { ...defaults, ...card } as Card;
}

export function createCard(input: CardInput, ctx: ModelContext): Card {
  const now = timestamp(ctx.clock);
  return {
    ...cardDefaults(),
    ...input,
    id: ctx.newId(),
    createdAt: now,
    updatedAt: now,
  };
}

export function textBlock(text: string, ctx: Pick<ModelContext, 'newId'>): TextBlock {
  return { id: ctx.newId(), type: 'text', text };
}

export function checklistItem(
  text: string,
  ctx: Pick<ModelContext, 'newId'>,
  checked = false,
): ChecklistItem {
  return { id: ctx.newId(), type: 'checklist', text, checked, subtaskCardId: null };
}

/** Drops checklist items with no text (empty rows left over while typing). */
export function cleanDetails(details: readonly DetailBlock[]): DetailBlock[] {
  return details.filter((b) => b.type !== 'checklist' || isFilled(b.text));
}

/** A copy of the entity with `updatedAt` set to now. */
export function touch<T extends { updatedAt: Timestamp }>(entity: T, clock: Clock): T {
  return { ...entity, updatedAt: timestamp(clock) };
}

export type FinishProblemCode =
  'titleRequired' | 'recurrenceRequired' | 'invalidRecurrence' | 'tabOrDateRequired';

/**
 * What still stops a card from being finished (WL 7.3, 7.7). Every card needs a title.
 * Recurring cards need a valid recurrence, unless they live behind a Weekly or Monthly tab
 * with no schedule (D-173); one-time cards need a tab or a date, except a
 * project's subtask cards, which travel with the project until scheduled (D-117). Daily,
 * idea and project cards need only the title (ideas default to Someday when filed, and
 * projects suggest their first subtask's tab).
 */
export function finishProblems(card: Card, kind: CardKind): Problem<FinishProblemCode>[] {
  const problems: Problem<FinishProblemCode>[] = [];
  if (!isFilled(card.title)) problems.push(problem('titleRequired', 'title'));
  if (kind === 'recurring') {
    const frequencyOnly = card.tabId === 'weekly' || card.tabId === 'monthly';
    if (!card.recurrence) {
      if (!frequencyOnly) problems.push(problem('recurrenceRequired', 'recurrence'));
    } else if (recurrenceProblems(card.recurrence).length > 0) {
      problems.push(problem('invalidRecurrence', 'recurrence'));
    }
  }
  if (
    kind === 'oneTime' &&
    card.tabId === null &&
    card.dueDate === null &&
    card.projectId === null
  ) {
    problems.push(problem('tabOrDateRequired', 'tabId'));
  }
  return problems;
}

export function canFinish(card: Card, kind: CardKind): boolean {
  return finishProblems(card, kind).length === 0;
}

export type FinishResult =
  { ok: true; card: Card } | { ok: false; problems: Problem<FinishProblemCode>[] };

/** Finishes a draft: trims the title, drops empty checklist rows and makes it active. */
export function finishCard(card: Card, kind: CardKind, clock: Clock): FinishResult {
  const problems = finishProblems(card, kind);
  if (problems.length > 0) return { ok: false, problems };
  return {
    ok: true,
    card: touch(
      { ...card, title: card.title.trim(), details: cleanDetails(card.details), status: 'active' },
      clock,
    ),
  };
}

export type CardProblemCode =
  | 'invalidDueDate'
  | 'invalidRecurrence'
  | 'duplicateBlockId'
  | 'doneAtMismatch'
  | 'invalidFiledOn'
  | 'invalidReviewKeptOn'
  | 'invalidMetricsResetOn'
  | 'invalidMovedFrom'
  | 'invalidPulledFrom'
  | 'invalidPauses'
  | 'invalidCardColor'
  | 'invalidColor'
  | 'invalidResetInterval'
  | 'invalidMetricsDisplay'
  | 'invalidDayPart'
  | 'invalidFollowUpOf';

/** Pauses in order, each with a start before its end; only the last may be open. */
function pausesValid(pauses: unknown): boolean {
  if (!Array.isArray(pauses)) return false;
  let previous: LocalDate | null = null;
  for (const [i, p] of (pauses as unknown[]).entries()) {
    if (typeof p !== 'object' || p === null) return false;
    const { from, until } = p as { from: unknown; until: unknown };
    if (!isLocalDate(from)) return false;
    if (until !== null && (!isLocalDate(until) || until <= from)) return false;
    if (until === null && i !== pauses.length - 1) return false;
    if (previous !== null && from < previous) return false;
    previous = until ?? from;
  }
  return true;
}

/** Data-integrity checks for any stored card, finished or not. */
export function cardProblems(card: Card): Problem<CardProblemCode>[] {
  const problems: Problem<CardProblemCode>[] = [];
  if (card.dueDate !== null && !isLocalDate(card.dueDate)) {
    problems.push(problem('invalidDueDate', 'dueDate'));
  }
  if (card.recurrence && recurrenceProblems(card.recurrence).length > 0) {
    problems.push(problem('invalidRecurrence', 'recurrence'));
  }
  if (hasDuplicates(card.details.map((b) => b.id))) {
    problems.push(problem('duplicateBlockId', 'details'));
  }
  if ((card.status === 'done') !== (card.doneAt !== null)) {
    problems.push(problem('doneAtMismatch', 'doneAt'));
  }
  if (card.filedOn !== null && !isLocalDate(card.filedOn)) {
    problems.push(problem('invalidFiledOn', 'filedOn'));
  }
  if (card.reviewKeptOn !== null && !isLocalDate(card.reviewKeptOn)) {
    problems.push(problem('invalidReviewKeptOn', 'reviewKeptOn'));
  }
  if (card.movedFrom !== null && !isLocalDate(card.movedFrom)) {
    problems.push(problem('invalidMovedFrom', 'movedFrom'));
  }
  if (card.pulledFrom !== null && !isLocalDate(card.pulledFrom)) {
    problems.push(problem('invalidPulledFrom', 'pulledFrom'));
  }
  if (!pausesValid(card.pauses)) problems.push(problem('invalidPauses', 'pauses'));
  if (card.metricsResetOn !== null && !isLocalDate(card.metricsResetOn)) {
    problems.push(problem('invalidMetricsResetOn', 'metricsResetOn'));
  }
  if (card.color !== null && !isHexColor(card.color)) {
    problems.push(problem('invalidCardColor', 'color'));
  }
  if (!tablePlaceValid(card.dayPart, card.dayPlace)) {
    problems.push(problem('invalidDayPart', 'dayPart'));
  }
  const followUpOf: unknown = card.followUpOf;
  if (
    followUpOf !== null &&
    (typeof followUpOf !== 'string' || !isFilled(followUpOf) || followUpOf === card.id)
  ) {
    problems.push(problem('invalidFollowUpOf', 'followUpOf'));
  }
  problems.push(...metricsOverrideProblems(card.metrics));
  return problems;
}
