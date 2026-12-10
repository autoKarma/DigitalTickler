/**
 * The app store (Zustand, D-068): the loaded settings, categories and cards, and the
 * actions that change them. Every write goes through the repositories first; the store
 * only changes once the write has succeeded.
 */
import { createStore, type StoreApi } from 'zustand/vanilla';
import type { Clock } from '@domain/clock';
import { todayView } from './selectors';
import {
  makeFollowUp,
  CATCH_UP_DAYS,
  catchUpOutcome,
  catchUpMove,
  changePastMark,
  type PastChange,
  archiveProject,
  completeCard,
  condenseTable,
  finishesProject,
  redoProject,
  emptyTable,
  fileCard,
  pullCard,
  moveRepeatingInBox,
  periodRecordsFrom,
  activePause,
  pauseCard,
  resumeCard,
  fileNewCard,
  fileNewCardIn,
  fileNewCardInRoutine,
  addItemToRoutine,
  moveItem,
  renameRoutine,
  moveToRoutine,
  followSubtask,
  scheduleSubtask,
  subtaskId,
  syncSubtasks,
  withoutSubtask,
  moveFromToday,
  putBackCard,
  reopenCard,
  askedHardToStart,
  breakIntoSteps,
  currentReviewDate,
  finishReview,
  looksHardToStart,
  pendingReview,
  rollover,
  saveCardEditsInRoutine,
  skipCard,
  tableAfterComplete,
  tableAfterPutBack,
  tableAfterSkip,
  tableAfterUndo,
  tableAfterUndoPutBack,
  tableFor,
  arrange,
  applyArrangement,
  tableItems,
  type ActionResult,
  type CatchUpItem,
  type FileNewResult,
  type FileTarget,
  type SubtaskTarget,
  type RoutineChoice,
  type RoutineFileResult,
  type RenameResult,
  type TodayTable,
  modeSwitch,
  type ModeSwitchPlan,
} from '@domain/advance';
import {
  createCard,
  defaultSettings,
  timestamp,
  type RecurrenceRule,
  type DayPart,
  kindOf,
  setChecked,
  toLocalDate,
  touch,
  type Card,
  type ChecklistItem,
  type CardKind,
  type CategoryId,
  type Timestamp,
  type IdGenerator,
  type Category,
  type CompletionRecord,
  type LocalDate,
  type ModeId,
  type Routine,
  type Zone,
  createZone,
  zoneProblems,
  type Settings,
  type TabId,
} from '@domain/model';
import {
  archiveForBulk,
  colorForBulk,
  metricsForBulk,
  moveForBulk,
  restoreForBulk,
  retypeForBulk,
  type LeftOut,
  type MetricsChoice,
} from '@domain/cards/bulk';
import {
  editCategory,
  newCategory,
  type CategoryChanges,
  type CategoryResult,
  type NewCategoryInput,
} from '@domain/cards/categories';
import { covers, metricsWindow } from '@domain/metrics';
import {
  addZoneTask,
  followTaskTitle,
  removeZoneTask,
  restoreZoneTask,
  unlinkFromZone,
  draftZoneCards as draftZoneCardsFor,
  fileZoneCards as fileZoneCardsFor,
  linkZoneCards,
  type ReviewChoices,
  type ZoneCardDraft,
  type RemovedTask,
} from '@domain/zones';
import { addDays } from '@domain/tabs';
import {
  buildPack,
  starterPack,
  type PackChoices,
  type PackId,
  type PackResult,
} from '@domain/packs';
import { backupToJson, parseBackup, type ImportError, type ParseResult } from '@data/backup';
import type { BackupSnapshot, Repositories } from '@data/repositories';
import type { ReviewMoves } from '@data/db';
import { keepStorage, type StorageLike, type StorageProtection } from '@data/storage';

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

export interface AppState {
  status: LoadStatus;
  /** Why loading failed, for the error screen. */
  error: string | null;
  settings: Settings;
  categories: Category[];
  cards: Card[];
  /** The routines: daily cards grouped onto one routine card (part 5.1). */
  routines: Routine[];
  /** The zones: lists of tasks for one area or group (Phase 8). */
  zones: Zone[];
  /** The local calendar day the app is showing. */
  today: LocalDate;
  /** Completion records dated today (a daily card with one is finished for the day). */
  todayRecords: CompletionRecord[];
  /** Completion records of the past week, before today (for catch-up, WL 8.8). */
  pastRecords: CompletionRecord[];
  /**
   * Completion records from the start of this week or this month, whichever is earlier, to
   * yesterday: which Weekly and Monthly cards are done this period (D-173).
   */
  periodRecords: CompletionRecord[];
  /** The day catch-up was last finished; earlier days aren't offered again (D-084). */
  catchUpFrom: LocalDate | null;
  /** The review day of the last weekly review finished (part 9.1, D-167). */
  reviewDoneOn: LocalDate | null;
  /** The day "Not now" hid the weekly review banner (part 9.1). */
  reviewSnoozedOn: LocalDate | null;
  /**
   * The cards moved during the current weekly review (part 9.2, D-169), once per move, so
   * Undo takes back one move. A card listed gets no skip at Finish.
   */
  reviewMoves: ReviewMoves | null;
  /** The Today table: the completed pile and the gaps left behind (WL 8.5). */
  table: TodayTable;
  /**
   * The records each card's metrics need, by card id, loaded on demand (`loadMetrics`) and
   * kept up to date by every change (D-092). Cleared when the day changes.
   */
  metricsRecords: Record<string, LoadedRecords>;
  /** Loads the records these cards' metrics need, unless they're loaded already. */
  loadMetrics: (ids: readonly string[]) => Promise<void>;
  /** Opens the database and loads everything. Safe to call more than once. */
  load: () => Promise<void>;
  /**
   * Starts the new day if the date has changed since the app loaded (it was left open past
   * midnight): runs the rollover again and starts a clean table.
   */
  refreshDay: () => Promise<void>;
  /**
   * Marks a past day of a card on the catch-up screen (WL 8.8), replacing any earlier
   * answer for that day; null clears it. A one-time card marked done is finished (D-084).
   */
  answerCatchUp: (
    item: CatchUpItem,
    outcome: 'completed' | 'skipped' | null,
  ) => Promise<CatchUpChange | null>;
  /**
   * Moves a card from catch-up to a later folder or date, as on Today, with the skip
   * recorded on that past day (D-086, D-087; `catchUpMove`).
   */
  moveFromCatchUp: (item: CatchUpItem, target: FileTarget) => Promise<CatchUpChange | null>;
  /**
   * Changes a card's mark on a past day shown on Today (part 13.7, D-203; `changePastMark`):
   * done, skipped (a one-time card to a folder or date), or cleared. Undo is `undoCatchUp`.
   */
  changePastDay: (item: CatchUpItem, change: PastChange) => Promise<CatchUpChange | null>;
  /** Undo for a catch-up answer or refile, or a past day's changed mark. */
  undoCatchUp: (change: CatchUpChange) => Promise<void>;
  /**
   * Marks several past items at once: a routine card's "Done: all" or "Skip the rest" in
   * catch-up (part 5.4). Returns the changes made, for one Undo.
   */
  answerAllCatchUp: (
    items: readonly CatchUpItem[],
    outcome: 'completed' | 'skipped',
  ) => Promise<CatchUpChange[]>;
  /** Undo for `answerAllCatchUp`: takes the changes back, the last first. */
  undoAllCatchUp: (changes: readonly CatchUpChange[]) => Promise<void>;
  /**
   * Closes catch-up: what is still unmarked stays blank and isn't offered again. Returns
   * the day it was offered from before, for Undo.
   */
  finishCatchUp: () => Promise<LocalDate | null>;
  /** Undo for `finishCatchUp`: offers those days again. */
  undoFinishCatchUp: (previous: LocalDate | null) => Promise<void>;
  /**
   * "Not now" on the weekly review banner: hides it until tomorrow (D-167). Returns the
   * day it was put off before, for Undo.
   */
  snoozeReview: () => Promise<LocalDate | null>;
  /** Undo for `snoozeReview`. */
  undoSnoozeReview: (previous: LocalDate | null) => Promise<void>;
  /**
   * Moves a card during the weekly review (part 9.2, D-169): as from a folder in the card box
   * (`moveInBox`), and remembered so it gets no skip at Finish. Undo: `undoMoveInReview`.
   */
  moveInReview: (id: string, target: FileTarget) => Promise<SubtaskChange | null>;
  undoMoveInReview: (change: SubtaskChange) => Promise<void>;
  /**
   * Finishes the weekly review on offer (WL 8.9; part 9.2): cards left in place are kept,
   * and those in a skipping section get a skip (`finishReview`). The review isn't offered
   * again. Null when no review is on offer.
   */
  completeReview: () => Promise<ReviewSummary | null>;
  /**
   * After a skip (part 9.3, D-170): true when the card looks hard to start (its third skip
   * since it was last done or asked about). The question then counts as asked.
   */
  askIfHardToStart: (id: string) => Promise<boolean>;
  /**
   * "Yes, make it a series of tasks" (D-170): a one-time card per step behind Next week; a
   * one-time card is finished. Undo: `undoBreakIntoSteps`.
   */
  breakIntoSteps: (id: string, steps: readonly string[]) => Promise<StepsChange | null>;
  undoBreakIntoSteps: (change: StepsChange) => Promise<void>;
  /** Saves the first-run mode choice (WL 4). */
  finishFirstRun: (mode: ModeId) => Promise<void>;
  /** Makes ids for new records (cards, detail lines). */
  newId: IdGenerator;
  /** A new, unsaved draft card (WL 7.3: white One-time by default). */
  newDraft: (categoryId?: CategoryId) => Card;
  /**
   * A follow-up of the card `id` waiting for the new-card editor to open on it (D-191,
   * D-193). It lives only in memory: saved once the user changes it, so a follow-up closed
   * untouched leaves nothing behind.
   */
  followUpDraft: Card | null;
  /** Readies a follow-up of the card `id` for the editor; false if there is no such card. */
  startFollowUp: (id: string) => boolean;
  /** The editor took the follow-up draft (or it is no longer wanted). */
  clearFollowUpDraft: () => void;
  /** Saves a card being written, so leaving the editor loses nothing. */
  saveDraft: (card: Card) => Promise<void>;
  /** Presses File on a card being written; saves it when nothing is missing. */
  fileDraft: (card: Card) => Promise<FileNewResult>;
  /** Drops a card being written on a tab: files it there at once (D-078). */
  fileDraftIn: (card: Card, tabId: TabId) => Promise<FileNewResult>;
  /**
   * Drops a daily card being written on a routine, or on "+ New routine" with a name: files
   * it and adds it to the routine at once (part 5.1).
   */
  fileDraftInRoutine: (
    card: Card,
    choice: NonNullable<RoutineChoice>,
  ) => Promise<RoutineFileResult>;
  /**
   * Saves changes to a finished card (the pencil); re-files it if its place changed. With a
   * routine choice, the card also joins that routine or (null) leaves its routine; a card
   * that is no longer daily leaves its routine.
   */
  saveEdits: (card: Card, routine?: RoutineChoice | 'keep') => Promise<RoutineFileResult>;
  /**
   * Saves a routine as given (rename, reorder, or an earlier version for Undo, part 5.2b):
   * its cards get its id, cards it no longer lists lose it. A routine that was deleted
   * comes back.
   */
  saveRoutine: (routine: Routine) => Promise<void>;
  /**
   * Adds a starter pack's picks (part 11.5, D-187): its cards, routine or zones, saved all
   * at once. Null when nothing was picked. What it returns goes to `undoStarterPack`.
   */
  addStarterPack: (id: PackId, choices: PackChoices) => Promise<PackResult | null>;
  /** Undo: takes away everything a starter pack added. */
  undoStarterPack: (added: PackResult) => Promise<void>;
  /** Renames a routine; refuses a blank name or one another routine has (D-109). */
  renameRoutine: (id: string, name: string) => Promise<RenameResult | null>;
  /** Moves one of a routine's items to a new place in its list. */
  moveRoutineItem: (id: string, cardId: string, index: number) => Promise<void>;
  /** Deletes a routine; its cards stay as daily cards of their own (D-109). */
  deleteRoutine: (id: string) => Promise<Routine | null>;
  /**
   * "+ New zone": a zone with this name and no tasks yet (part 8.2). It is there at once, so
   * typing carries straight on into its tasks; `saved` resolves once it is written.
   */
  createZone: (name: string) => { zone: Zone; saved: Promise<void> };
  /**
   * Changes a zone as it is edited (D-163): shown at once, then saved in order behind
   * earlier changes. Resolves once it is saved.
   */
  updateZone: (id: string, change: (zone: Zone, ctx: { clock: Clock }) => Zone) => Promise<void>;
  /** A typed line becomes a task (weekly), at the end of the zone; returns it. */
  addTaskToZone: (zoneId: string, title: string) => { id: string } | null;
  /** After a task's title was edited: its card takes the new title (D-163). */
  followZoneTask: (zoneId: string, taskId: string) => Promise<void>;
  /** Removes a task; its card stays, let go of the zone. Returns what Undo needs. */
  removeTaskFromZone: (zoneId: string, taskId: string) => Promise<ZoneTaskRemoval | null>;
  undoRemoveZoneTask: (removal: ZoneTaskRemoval) => Promise<void>;
  /** Deletes a zone; its cards stay in the box (D-163). Returns what Undo needs. */
  deleteZone: (id: string) => Promise<ZoneDeletion | null>;
  undoDeleteZone: (deletion: ZoneDeletion) => Promise<void>;
  /**
   * "Create cards" (part 8.3, D-164): draft cards for the zone's tasks without one, for the
   * review screen. Nothing is saved.
   */
  draftZoneCards: (zoneId: string) => ZoneCardDraft[];
  /**
   * File on the review screen: the drafts become cards in the box, linked to their tasks, in
   * one transaction. Returns what Undo needs, or null if the zone is gone.
   */
  fileZoneCards: (
    zoneId: string,
    drafts: readonly ZoneCardDraft[],
    choices: ReviewChoices,
  ) => Promise<ZoneCardsFiled | null>;
  /** Undo for File: the new cards go, and their tasks show no card again. */
  undoFileZoneCards: (filed: ZoneCardsFiled) => Promise<void>;
  /** "+ Add item": a new daily card with this title, at the end of the routine (D-107). */
  addToRoutine: (routineId: string, title: string) => Promise<RoutineFileResult>;
  /**
   * Takes a card out of its routine (it stays a daily card); a routine left with no cards
   * goes. Returns the routine as it was, for Undo (`saveRoutine`).
   */
  removeFromRoutine: (cardId: string) => Promise<Routine | null>;
  /** Deletes a card (or discards a draft); returns what is needed to undo it. */
  deleteCard: (id: string) => Promise<DeletedCard | null>;
  /**
   * Bulk actions on the Cards page (part 7.2b, D-135), card by card in the order given.
   * Each returns one change for one Undo (`undoBulk`).
   */
  /** `pause`: the daily and recurring cards to pause (the Move pop-up's answers, D-136). */
  bulkMove: (
    ids: readonly string[],
    target: FileTarget,
    pause?: ReadonlySet<string>,
  ) => Promise<BulkChange>;
  /** A paused card back on its schedule from today (Resume now, D-139); Undo: `undoMoveInBox`. */
  resumeCard: (id: string) => Promise<SubtaskChange | null>;
  bulkArchive: (ids: readonly string[]) => Promise<BulkChange>;
  bulkRestore: (ids: readonly string[]) => Promise<BulkChange>;
  /** To `categoryId`; for a recurring type, each card's new rule (null: keep its own). */
  bulkRetype: (
    ids: readonly string[],
    categoryId: CategoryId,
    rules?: Readonly<Record<string, RecurrenceRule | null>>,
  ) => Promise<BulkChange>;
  /** The cards' own color, or their type's again (null) (part 7.2d, D-141). */
  bulkColor: (ids: readonly string[], color: string | null) => Promise<BulkChange>;
  /** Metrics on, off, or as in Settings for the cards (part 7.2d, D-141). */
  bulkMetrics: (ids: readonly string[], choice: MetricsChoice) => Promise<BulkChange>;
  undoBulk: (change: BulkChange) => Promise<void>;
  /** Deletes the cards (with what each takes along); Undo is `restoreAll`. */
  deleteAll: (ids: readonly string[]) => Promise<DeletedCard[]>;
  restoreAll: (deleted: readonly DeletedCard[]) => Promise<void>;
  /** Ticks or unticks a subtask line on a project card; its subtask card follows (6.2b). */
  tickSubtask: (projectId: string, lineId: string, checked: boolean) => Promise<void>;
  /**
   * Schedules a project's subtask card in a folder or on a date, or sends it back to travel
   * with its project (6.3a, D-121). Returns the card before and after, for Undo; null if
   * the card is not a subtask.
   */
  scheduleSubtask: (cardId: string, target: SubtaskTarget) => Promise<SubtaskChange | null>;
  /**
   * Schedules a subtask of a project still being written (6.3b, D-121). The project is
   * filed first, behind the scenes, as File would (Someday unless it has a tab or a date),
   * so its subtask cards are real; File later puts it in its place. Fails as File does
   * (a title is needed). `change` is null when the line has no text.
   */
  scheduleWhileWriting: (
    project: Card,
    lineId: string,
    target: SubtaskTarget,
  ) => Promise<WritingSchedule>;
  /** Undo for `scheduleSubtask`: the card goes back where it was. */
  undoScheduleSubtask: (change: SubtaskChange) => Promise<void>;
  /** Puts a deleted card back, with its completion records (Undo). */
  restoreCard: (deleted: DeletedCard) => Promise<void>;
  /** Completes a card on the Today table (left half, WL 8.4). */
  completeOnTable: (id: string) => Promise<TableOutcome | null>;
  /**
   * Completes a card from an opened folder in the card box (part 6.4): like completing it on
   * Today, but it goes straight to the done pile, with no gap on the table.
   */
  completeInBox: (id: string) => Promise<TableOutcome | null>;
  /**
   * Moves a card from an opened folder to another folder or date (part 6.4). Nothing is
   * recorded: the card wasn't due today, so it isn't a skip. A recurring card is pulled to
   * an earlier day instead (part 7.1, D-102).
   */
  moveInBox: (id: string, target: FileTarget) => Promise<SubtaskChange | null>;
  /** Undo for `moveInBox`: the card goes back as it was. */
  undoMoveInBox: (change: SubtaskChange) => Promise<void>;
  /** Skips a daily or recurring card on the Today table (right half, WL 8.7). */
  skipOnTable: (id: string) => Promise<TableOutcome | null>;
  /**
   * Moves a card off the Today table to a later folder or date: a skip for today, by type
   * (D-081, D-083; `moveFromToday`).
   */
  moveOnTable: (id: string, target: FileTarget) => Promise<TableOutcome | null>;
  /** Undoes a complete, skip or reschedule from the Today table. */
  undoOnTable: (outcome: TableOutcome) => Promise<void>;
  /**
   * A routine card (part 5.2a): completes, or skips, every one of these cards still on the
   * table, one after the other. Returns what each did, for one Undo.
   */
  completeAllOnTable: (ids: readonly string[]) => Promise<TableOutcome[]>;
  skipAllOnTable: (ids: readonly string[]) => Promise<TableOutcome[]>;
  /** Undo for `completeAllOnTable` / `skipAllOnTable`. */
  undoAllOnTable: (outcomes: readonly TableOutcome[]) => Promise<void>;
  /**
   * Puts a card completed, skipped or moved off the table today back on it, from the
   * Finished today sheet (D-100): it goes back where it was and the records the tap added
   * are removed (any it replaced come back). Null if there is nothing to put back.
   */
  putBackOnTable: (id: string) => Promise<PutBack | null>;
  /** Undo for `putBackOnTable`: the card is finished again, on its pile. */
  undoPutBack: (change: PutBack) => Promise<void>;
  /** Closes the gaps left by completed cards (WL 8.5). */
  condense: () => Promise<void>;
  /**
   * Moves a card, gap or routine on the Today table into an area (D-182), at `index` among
   * what is already there (at the end when omitted). Daily and recurring cards and routines
   * remember the spot; other cards keep it for today.
   */
  arrangeOnTable: (id: string, part: DayPart, index?: number) => Promise<void>;
  /** Changes some settings and saves them. */
  updateSettings: (changes: Partial<Settings>) => Promise<void>;
  /** What switching the card box layout to `mode` would move (part 10.3, D-176). */
  planModeSwitch: (mode: ModeId) => ModeSwitchPlan;
  /** Switches the layout and moves the cards as planned; one Undo (`undoModeSwitch`). */
  switchMode: (mode: ModeId) => Promise<ModeSwitchChange | null>;
  undoModeSwitch: (change: ModeSwitchChange) => Promise<void>;
  /** Adds a card type of the user's own (WL 5.9; part 7.3b). */
  addCategory: (input: NewCategoryInput) => Promise<CategoryResult>;
  /** Changes a type's name (own types only), color or default frequency (D-152, D-153). */
  editCategory: (id: string, changes: CategoryChanges) => Promise<CategoryResult>;
  /** Deletes one of the user's types, moving its cards to `toId` first (D-154). */
  deleteCategory: (id: string, toId: string) => Promise<CategoryDeletion | null>;
  /** Undo for `deleteCategory`: the type and its cards come back as they were. */
  undoDeleteCategory: (deletion: CategoryDeletion) => Promise<void>;
  /** When the data was last exported (part 7.3c), or null if it never was. */
  lastExported: Timestamp | null;
  /** Whether the browser keeps the data for good (D-177); null until it has been asked. */
  storage: StorageProtection | null;
  /** Asks the browser to keep the data for good; done on every open and from Settings. */
  keepStorage: () => Promise<StorageProtection>;
  /** A full backup as a JSON file's name and text; remembers when (D-067, part 7.3c). */
  exportData: () => Promise<{ fileName: string; json: string }>;
  /** Checks a backup file before importing it: what's in it, or why it can't be used. */
  readBackup: (text: string) => ParseResult;
  /**
   * Replaces all data with the backup's (D-067), keeping a snapshot of what was there for
   * Undo (D-156). Everything is loaded again afterwards.
   */
  importData: (text: string) => Promise<ImportOutcome>;
  /** Undo for `importData`: everything goes back to the snapshot. */
  undoImport: (snapshot: BackupSnapshot) => Promise<void>;
  /** The message shown at the bottom of the screen; it outlives the screen that set it. */
  /**
   * A project just finished (WL 8.6, part 6.5): confetti and congratulations, then the user
   * archives it or reschedules it to do it again.
   */
  celebration: Celebration | null;
  /** Archives the finished project; closing the question does this too (D-128). */
  archiveFinished: () => Promise<ProjectChange | null>;
  /** Reschedules the finished project to do it again: its subtasks are unticked (D-128). */
  redoFinished: (target: FileTarget) => Promise<ProjectChange | null>;
  /** Undo for either: the project and its subtask cards go back as they were. */
  undoProjectChange: (change: ProjectChange) => Promise<void>;
  toast: ToastMessage | null;
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  /** Closes the toast; with an id, only if that toast is still the one showing. */
  dismissToast: (id?: number) => void;
}

/** A card's records dated `from` onwards (null = all of them). */
export interface LoadedRecords {
  from: LocalDate | null;
  records: CompletionRecord[];
}

export interface Celebration {
  projectId: string;
  title: string;
}

export interface ProjectChange {
  /** The cards as they were (the project, and for a reschedule its subtask cards). */
  before: Card[];
  after: Card[];
  /** The table before, when the project was taken off today's done pile. */
  table?: TodayTable;
}

export type ImportOutcome =
  | { ok: true; cards: number; exportedAt: Timestamp | null; snapshot: BackupSnapshot }
  | { ok: false; error: ImportError };

/** A deleted card type and its cards as they were, for Undo (D-154). */
export interface CategoryDeletion {
  category: Category;
  /** Where its cards went. */
  to: Category;
  cards: Card[];
}

export interface ToastMessage {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** A second action, shown before the first (D-193). */
  secondary?: { label: string; onAction: () => void };
}

/** What a tap on the Today table did, with what is needed to undo it. */
export interface TableOutcome {
  before: Card;
  after: Card;
  /** Records it added. */
  records: CompletionRecord[];
  /** Earlier records for the same card and day that it replaced (D-091). */
  removed: CompletionRecord[];
  completed: boolean;
}

/** What putting a card back on Today changed, with what is needed to undo it. */
export interface PutBack {
  before: Card;
  after: Card;
  /** Records it deleted (the ones the tap added). */
  deleted: CompletionRecord[];
  /** Records it saved again (the ones the tap replaced). */
  restored: CompletionRecord[];
  /** The table before, for putting the card back on its pile on Undo. */
  table: TodayTable;
}

/** What a catch-up answer changed, with what is needed to undo it. */
/** What a finished weekly review did (part 9.2), for the summary. */
export interface ReviewSummary {
  reviewDate: LocalDate;
  /** The cards that got a skip, in section order. */
  skipped: Card[];
  /** How many cards were left where they were (including those skipped). */
  kept: number;
  /** How many cards were moved during the review. */
  moved: number;
  /** The skipped cards that now look hard to start (D-170), asked about on the summary. */
  hardToStart: Card[];
}

/** What breaking a card into steps changed (part 9.3), for Undo. */
export interface StepsChange {
  before: Card;
  after: Card;
  steps: Card[];
}

export interface CatchUpChange {
  before: Card;
  after: Card;
  /** Records it added. */
  records: CompletionRecord[];
  /** Earlier records for that day that it replaced. */
  removed: CompletionRecord[];
}

export interface DeletedCard {
  card: Card;
  records: CompletionRecord[];
  /** The routine it was in, as it was, so Undo puts it back in its place. */
  routine?: Routine;
  /** A deleted project's subtask cards, deleted with it (D-117). */
  subtasks?: { card: Card; records: CompletionRecord[] }[];
  /** A deleted subtask card's project, as it was (with the card's line). */
  project?: Card;
}

/** Why a bulk action left a card as it was. `noMetrics`: an idea or project (D-141). */
export type BulkLeftOut = LeftOut | 'unchanged' | 'noMetrics';

/** What a bulk action changed (part 7.2b), with what is needed to undo it in one go. */
export interface BulkChange {
  /** The selected cards it changed. */
  changed: string[];
  /** The selected cards it left as they were, and why (when there is a reason to say). */
  left: { id: string; reason: BulkLeftOut }[];
  /** Every card it changed or removed, as it was (subtask cards and projects included). */
  cardsBefore: Card[];
  /** Cards it made (a project's subtask cards). */
  cardsCreated: string[];
  /** Every routine it changed or removed, as it was. */
  routinesBefore: Routine[];
  routinesCreated: string[];
}

/** A task taken off a zone, with its card as it was (part 8.2). */
export interface ZoneTaskRemoval {
  zoneId: string;
  removed: RemovedTask;
  cardBefore: Card | null;
}

/** Cards filed from a zone's review (part 8.3). */
export interface ZoneCardsFiled {
  zoneId: string;
  cardIds: string[];
}

/** A deleted zone, with its cards as they were (part 8.2). */
export interface ZoneDeletion {
  zone: Zone;
  cardsBefore: Card[];
}

/** A subtask card scheduled (or sent back to its project), with what is needed to undo it. */
export interface SubtaskChange {
  before: Card;
  after: Card;
}

export type WritingSchedule =
  { ok: true; project: Card; change: SubtaskChange | null } | Extract<FileNewResult, { ok: false }>;

export type AppStore = StoreApi<AppState>;

export interface AppStoreDeps {
  /** Opens the database; called once, by the first `load()`. */
  connect: () => Promise<Repositories>;
  clock: Clock;
  newId: IdGenerator;
  /** The browser's storage manager (D-177); none in tests unless one is passed. */
  storage?: StorageLike | undefined;
}

/** A layout switch, for its Undo (D-176). */
export interface ModeSwitchChange {
  from: ModeId;
  to: ModeId;
  /** The moved cards as they were. */
  before: Card[];
  after: Card[];
}

export function createAppStore({ connect, clock, newId, storage }: AppStoreDeps): AppStore {
  let repos: Promise<Repositories> | null = null;
  let toastSeq = 0;
  let refreshing = false;
  /** Bumped by every write to the completions, so a metrics load can tell it went stale. */
  let recordsVersion = 0;
  let metricsQueue = new Set<string>();
  let metricsFlush: Promise<void> | null = null;
  const repositories = () => (repos ??= connect());

  return createStore<AppState>()((set, get) => {
    /** The cards with some saved (added or replaced) and some removed. */
    function withCards(save: readonly Card[], remove: readonly string[] = []): Card[] {
      const gone = new Set(remove);
      let next = get().cards.filter((c) => !gone.has(c.id));
      for (const card of save) next = upsert(next, card);
      return next;
    }

    /** A save finished a project (its last line ticked): time to celebrate (WL 8.6). */
    function celebrateIf(before: Card | undefined, after: Card, kind: CardKind) {
      if (finishesProject(before, after, kind)) {
        set({ celebration: { projectId: after.id, title: after.title } });
      }
    }

    /**
     * Brings a project's subtask cards in step with it (D-117), as `syncSubtasks` says. Any
     * card may have been a project before, so this runs for every card that is saved.
     */
    function subtaskSync(card: Card, kind: CardKind, today: LocalDate) {
      const subtasks = get().cards.filter((c) => c.projectId === card.id);
      return syncSubtasks(card, kind, subtasks, today, { clock, newId });
    }

    /** Saves a card with its subtask cards in one transaction; returns the card as saved. */
    async function saveWithSubtasks(card: Card, kind: CardKind, today: LocalDate): Promise<Card> {
      const before = get().cards.find((c) => c.id === card.id);
      const sync = subtaskSync(card, kind, today);
      await (await repositories()).cards.change([sync.project, ...sync.save], sync.remove);
      set({ cards: withCards([sync.project, ...sync.save], sync.remove) });
      celebrateIf(before, sync.project, kind);
      return sync.project;
    }

    /** A subtask card was finished, re-opened or renamed: its line on the project follows. */
    async function followProject(subtask: Card): Promise<void> {
      if (subtask.projectId === null) return;
      const project = get().cards.find((c) => c.id === subtask.projectId);
      if (!project) return;
      const next = followSubtask(project, subtask, { clock });
      if (next === project) return;
      await (await repositories()).cards.save(next);
      set({ cards: upsert(get().cards, next) });
      celebrateIf(project, next, kindOf(next.categoryId, get().categories) ?? 'oneTime');
    }

    /**
     * Runs a bulk action over the selected cards one by one (each sees the cards and
     * routines as the one before left them), then works out what changed for one Undo.
     */
    async function bulk(
      ids: readonly string[],
      each: (card: Card, kind: CardKind, today: LocalDate) => Promise<BulkLeftOut | null>,
    ): Promise<BulkChange> {
      const cardsBefore = get().cards;
      const routinesBefore = get().routines;
      const today = toLocalDate(clock.now());
      const changed: string[] = [];
      const left: BulkChange['left'] = [];
      for (const id of ids) {
        const card = get().cards.find((c) => c.id === id);
        if (!card) continue;
        const reason = await each(
          card,
          kindOf(card.categoryId, get().categories) ?? 'oneTime',
          today,
        );
        if (reason === null) changed.push(id);
        else left.push({ id, reason });
      }
      set({ today });
      const cards = diff(cardsBefore, get().cards);
      const routines = diff(routinesBefore, get().routines);
      return {
        changed,
        left,
        cardsBefore: cards.old,
        cardsCreated: cards.created,
        routinesBefore: routines.old,
        routinesCreated: routines.created,
      };
    }

    /** Saves one card a bulk action changed, keeping subtasks and projects in step. */
    async function saveBulk(card: Card, today: LocalDate): Promise<void> {
      const kind = kindOf(card.categoryId, get().categories) ?? 'oneTime';
      const saved = await saveWithSubtasks(card, kind, today);
      await followProject(saved);
    }

    /** Runs a filing rule for the card's type and saves the result when it succeeds. */
    async function store(
      rule: (kind: CardKind, today: LocalDate, settings: Settings) => FileNewResult,
      card: Card,
    ): Promise<FileNewResult> {
      const { categories, settings } = get();
      const kind = kindOf(card.categoryId, categories) ?? 'oneTime';
      const today = toLocalDate(clock.now());
      const result = rule(kind, today, settings);
      if (!result.ok) return result;
      const saved = await saveWithSubtasks(result.card, kind, today);
      set({ today });
      return { ...result, card: saved };
    }

    /** Runs a routine filing rule and saves the card with the routines it changed. */
    async function storeInRoutine(
      rule: (kind: CardKind, today: LocalDate, settings: Settings) => RoutineFileResult,
      card: Card,
    ): Promise<RoutineFileResult> {
      const { categories, settings } = get();
      const kind = kindOf(card.categoryId, categories) ?? 'oneTime';
      const today = toLocalDate(clock.now());
      const result = rule(kind, today, settings);
      if (!result.ok) return result;
      const previous = get().cards.find((c) => c.id === card.id);
      const sync = subtaskSync(result.card, kind, today);
      const r = await repositories();
      await r.routines.saveCardIn(sync.project, result.move);
      // Projects are never in routines, so their subtask cards need a write of their own.
      if (sync.save.length > 0 || sync.remove.length > 0)
        await r.cards.change(sync.save, sync.remove);
      set({
        cards: withCards([sync.project, ...sync.save], sync.remove),
        routines: withRoutines(get().routines, result.move.save, result.move.remove),
        today,
      });
      celebrateIf(previous, sync.project, kind);
      await followProject(sync.project);
      return { ...result, card: sync.project };
    }

    /** Runs a Today-table action on a card and saves the card, its records and the table. */
    async function act(
      id: string,
      completed: boolean,
      action: (card: Card, kind: CardKind, today: LocalDate) => ActionResult,
      fromBox = false,
    ): Promise<TableOutcome | null> {
      const { cards, categories, settings } = get();
      const before = cards.find((c) => c.id === id);
      const kind = before && kindOf(before.categoryId, categories);
      if (!before || kind === undefined) return null;
      const today = get().today;
      const { card: after, records } = action(before, kind, today);
      const r = await repositories();
      // One answer per card and day: a new record replaces an earlier one (D-091).
      const removed = (
        await Promise.all(
          [...new Set(records.map((rec) => rec.date))].map((date) =>
            r.completions.forCardOn(id, date),
          ),
        )
      ).flat();
      await Promise.all(removed.map((rec) => r.completions.delete(rec.id)));
      await r.cards.save(after);
      await r.completions.saveMany(records);
      // Kept for the Finished today sheet, to put the card back later (D-100).
      const finished = { before, added: records, replaced: removed };
      const table = completed
        ? tableAfterComplete(get().table, id, !fromBox && !settings.autoCondense, finished)
        : tableAfterSkip(get().table, id, finished);
      await r.meta.setTodayTable(table);
      set({ cards: upsert(get().cards, after), ...loadedRecords(records, removed), table });
      await followProject(after);
      // Completing a whole project from its title celebrates too (D-128).
      if (completed && kind === 'project') {
        set({ celebration: { projectId: after.id, title: after.title } });
      }
      return { before, after, records, removed, completed };
    }

    /**
     * The records in the store (today's, the past week's and those loaded for metrics), with
     * some added and some removed.
     */
    function loadedRecords(
      added: readonly CompletionRecord[],
      removed: readonly CompletionRecord[],
    ): Pick<AppState, 'todayRecords' | 'pastRecords' | 'periodRecords' | 'metricsRecords'> {
      recordsVersion += 1;
      const { today, todayRecords, pastRecords, periodRecords, metricsRecords, settings } = get();
      const periodFrom = periodRecordsFrom(today, settings.weekStartsOn);
      const pastFrom = addDays(today, -CATCH_UP_DAYS);
      const gone = new Set(removed.map((rec) => rec.id));
      const kept = (list: readonly CompletionRecord[]) => list.filter((rec) => !gone.has(rec.id));
      const metrics = { ...metricsRecords };
      for (const cardId of new Set([...added, ...removed].map((rec) => rec.cardId))) {
        const loaded = metrics[cardId];
        if (!loaded) continue;
        metrics[cardId] = {
          from: loaded.from,
          records: [
            ...kept(loaded.records),
            ...added.filter(
              (rec) => rec.cardId === cardId && (loaded.from === null || rec.date >= loaded.from),
            ),
          ],
        };
      }
      return {
        todayRecords: [...kept(todayRecords), ...added.filter((rec) => rec.date === today)],
        pastRecords: [
          ...kept(pastRecords),
          ...added.filter((rec) => rec.date >= pastFrom && rec.date < today),
        ],
        periodRecords: [
          ...kept(periodRecords),
          ...added.filter((rec) => rec.date >= periodFrom && rec.date < today),
        ],
        metricsRecords: metrics,
      };
    }

    /** Loads the queued cards' metrics records in one go (D-092). */
    async function flushMetrics(): Promise<void> {
      const ids = [...metricsQueue];
      metricsQueue = new Set();
      metricsFlush = null;
      const r = await repositories();
      for (;;) {
        const { cards, categories, settings, today, metricsRecords } = get();
        const wanted = ids.flatMap((id) => {
          const card = cards.find((c) => c.id === id);
          if (!card) return [];
          const kind = kindOf(card.categoryId, categories);
          const window = metricsWindow({ card, kind, settings: settings.metrics, today });
          const loaded = metricsRecords[id];
          if (window === null || (loaded && covers(loaded.from, window))) return [];
          return [{ id, from: window.from }];
        });
        if (wanted.length === 0) return;
        const version = recordsVersion;
        const day = today;
        const lists = await Promise.all(
          wanted.map(({ id, from }) => r.completions.forCard(id, from ?? undefined)),
        );
        // A change landed (or the day turned) while reading: read again.
        if (version !== recordsVersion || day !== get().today) continue;
        const next = { ...get().metricsRecords };
        wanted.forEach(({ id, from }, i) => {
          next[id] = { from, records: lists[i] ?? [] };
        });
        set({ metricsRecords: next });
        return;
      }
    }

    /**
     * Changes a card's answer for a past day (catch-up): replaces that day's records with
     * the ones `change` returns, and saves the card if it changed.
     */
    async function changeCatchUp(
      item: CatchUpItem,
      change: (card: Card, kind: CardKind) => ActionResult,
    ): Promise<CatchUpChange | null> {
      const { cards, categories, pastRecords } = get();
      const before = cards.find((c) => c.id === item.cardId);
      const kind = before && kindOf(before.categoryId, categories);
      if (!before || kind === undefined) return null;
      const { card: after, records } = change(before, kind);
      const r = await repositories();
      const removed = pastRecords.filter(
        (rec) => rec.cardId === item.cardId && rec.date === item.date,
      );
      await Promise.all(removed.map((rec) => r.completions.delete(rec.id)));
      if (after !== before) await r.cards.save(after);
      await r.completions.saveMany(records);
      set({ cards: upsert(get().cards, after), ...loadedRecords(records, removed) });
      await followProject(after);
      return { before, after, records, removed };
    }

    /** Zone writes, one after another, so a quick run of edits is saved in order (D-163). */
    let zoneWrites: Promise<void> = Promise.resolve();
    function writeZone(write: (r: Repositories) => Promise<void>): Promise<void> {
      const next = zoneWrites.then(async () => {
        await write(await repositories());
      });
      zoneWrites = next.catch(() => undefined);
      return next;
    }

    /**
     * Loads everything for today. On the first open of a new day it first moves the box
     * forward (the rollover, WL 8.8; D-061–D-063) and saves the result.
     */
    async function startDay(): Promise<void> {
      const r = await repositories();
      const today = toLocalDate(clock.now());
      const [
        settings,
        categories,
        stored,
        lastOpened,
        catchUpFrom,
        loaded,
        routines,
        lastExported,
        zones,
        storedReviewDoneOn,
        reviewSnoozedOn,
        reviewMoves,
      ] = await Promise.all([
        r.settings.get(),
        r.categories.list(),
        r.meta.todayTable(),
        r.meta.lastOpened(),
        r.meta.catchUpFrom(),
        r.cards.list(),
        r.routines.list(),
        r.meta.lastExported(),
        r.zones.list(),
        r.meta.reviewDoneOn(),
        r.meta.reviewSnoozedOn(),
        r.meta.reviewMoves(),
      ]);
      let cards = loaded;
      const pastFrom = addDays(today, -CATCH_UP_DAYS);
      const yesterday = addDays(today, -1);
      if (lastOpened !== null && lastOpened < today) {
        recordsVersion += 1;
        const result = rollover(
          {
            cards,
            categories,
            records: await r.completions.between(pastFrom, yesterday),
            lastOpened,
            today,
            catchUpFrom: catchUpFrom ?? undefined,
            mode: settings.mode,
          },
          { clock, newId },
        );
        await r.cards.saveMany(result.cards);
        await r.completions.saveMany(result.records);
        for (const card of result.cards) cards = upsert(cards, card);
      }
      if (lastOpened !== today) await r.meta.setLastOpened(today);
      // On the very first open there is nothing to catch up on before today.
      if (lastOpened === null && catchUpFrom === null) await r.meta.setCatchUpFrom(today);
      // Nor a weekly review from before the app was first opened (D-167).
      let reviewDoneOn = storedReviewDoneOn;
      if (lastOpened === null && reviewDoneOn === null) {
        reviewDoneOn = currentReviewDate(today, settings);
        await r.meta.setReviewDoneOn(reviewDoneOn);
      }
      const [todayRecords, pastRecords, periodRecords] = await Promise.all([
        r.completions.onDate(today),
        r.completions.between(pastFrom, yesterday),
        r.completions.between(periodRecordsFrom(today, settings.weekStartsOn), yesterday),
      ]);
      set({
        status: 'ready',
        settings,
        categories,
        cards,
        routines,
        zones,
        today,
        todayRecords,
        pastRecords,
        periodRecords,
        metricsRecords: {},
        catchUpFrom: catchUpFrom ?? (lastOpened === null ? today : null),
        reviewDoneOn,
        reviewSnoozedOn,
        reviewMoves,
        table: tableFor(stored, today),
        lastExported,
      });
    }

    return {
      status: 'idle',
      error: null,
      settings: defaultSettings(),
      categories: [],
      cards: [],
      routines: [],
      zones: [],
      today: toLocalDate(clock.now()),
      todayRecords: [],
      pastRecords: [],
      periodRecords: [],
      catchUpFrom: null,
      reviewDoneOn: null,
      reviewSnoozedOn: null,
      reviewMoves: null,
      table: emptyTable(toLocalDate(clock.now())),
      metricsRecords: {},
      newId,

      loadMetrics(ids) {
        for (const id of ids) metricsQueue.add(id);
        // Strips ask one by one as they mount; read them together.
        // A failed read leaves the strips empty; they ask again next time.
        metricsFlush ??= Promise.resolve()
          .then(flushMetrics)
          .catch(() => undefined);
        return metricsFlush;
      },

      celebration: null,

      async archiveFinished() {
        const { celebration, cards, settings, today } = get();
        set({ celebration: null });
        const before = celebration && cards.find((c) => c.id === celebration.projectId);
        if (!before) return null;
        const after = archiveProject(before, today, settings, { clock });
        await (await repositories()).cards.save(after);
        set({ cards: upsert(get().cards, after) });
        return { before: [before], after: [after] };
      },

      async redoFinished(target) {
        const { celebration, cards, settings, today, table } = get();
        set({ celebration: null });
        const before = celebration && cards.find((c) => c.id === celebration.projectId);
        if (!before) return null;
        const subtasks = cards.filter((c) => c.projectId === before.id);
        const redone = redoProject(before, subtasks, target, today, settings, { clock });
        const after = [redone.project, ...redone.subtasks];
        const r = await repositories();
        await r.cards.saveMany(after);
        // Off today's done pile (it was completed from its title): it's to do again.
        const onPile = table.done.includes(before.id);
        const nextTable = onPile ? tableAfterUndo(table, before.id) : table;
        if (onPile) await r.meta.setTodayTable(nextTable);
        set({ cards: withCards(after), table: nextTable });
        return { before: [before, ...subtasks], after, ...(onPile && { table }) };
      },

      async undoProjectChange({ before, table }) {
        const r = await repositories();
        await r.cards.saveMany(before);
        if (table) await r.meta.setTodayTable(table);
        set({ cards: withCards(before), ...(table && { table }) });
      },

      toast: null,
      showToast(toast) {
        toastSeq += 1;
        set({ toast: { ...toast, id: toastSeq } });
      },
      dismissToast(id) {
        if (id === undefined || get().toast?.id === id) set({ toast: null });
      },

      async load() {
        if (get().status === 'loading' || get().status === 'ready') return;
        set({ status: 'loading', error: null });
        try {
          await startDay();
          void get().keepStorage();
        } catch (error) {
          repos = null;
          set({ status: 'error', error: error instanceof Error ? error.message : String(error) });
        }
      },

      async refreshDay() {
        if (get().status !== 'ready' || refreshing) return;
        if (toLocalDate(clock.now()) === get().today) return;
        refreshing = true;
        try {
          await startDay();
        } finally {
          refreshing = false;
        }
      },

      answerCatchUp(item, outcome) {
        return changeCatchUp(item, (before, kind) => {
          let card =
            kind === 'oneTime' && before.status === 'done' && outcome !== 'completed'
              ? reopenCard(before, { clock })
              : before;
          let records: CompletionRecord[] = [];
          if (outcome !== null) {
            ({ card, records } = catchUpOutcome(card, kind, item.date, outcome, { clock, newId }));
          }
          return { card, records };
        });
      },

      moveFromCatchUp(item, target) {
        return changeCatchUp(item, (before, kind) =>
          catchUpMove(before, kind, item.date, target, get().today, get().settings, {
            clock,
            newId,
          }),
        );
      },

      changePastDay(item, change) {
        const { pastRecords, today, settings } = get();
        let latest: CompletionRecord | undefined;
        for (const rec of pastRecords) {
          if (rec.cardId !== item.cardId || rec.date !== item.date) continue;
          if (!latest || latest.recordedAt <= rec.recordedAt) latest = rec;
        }
        const current =
          latest?.outcome === 'completed' || latest?.outcome === 'skipped' ? latest.outcome : null;
        return changeCatchUp(item, (before, kind) =>
          changePastMark(
            before,
            kind,
            change,
            { date: item.date, current, today, settings },
            { clock, newId },
          ),
        );
      },

      async undoCatchUp({ before, records, removed }) {
        const r = await repositories();
        await r.cards.save(before);
        await Promise.all(records.map((rec) => r.completions.delete(rec.id)));
        await r.completions.saveMany(removed);
        set({ cards: upsert(get().cards, before), ...loadedRecords(removed, records) });
        await followProject(before);
      },

      async answerAllCatchUp(items, outcome) {
        const changes: CatchUpChange[] = [];
        for (const item of items) {
          const change = await get().answerCatchUp(item, outcome);
          if (change) changes.push(change);
        }
        return changes;
      },

      async undoAllCatchUp(changes) {
        for (const change of [...changes].reverse()) await get().undoCatchUp(change);
      },

      async finishCatchUp() {
        const { today, catchUpFrom: previous } = get();
        await (await repositories()).meta.setCatchUpFrom(today);
        set({ catchUpFrom: today });
        return previous;
      },

      async undoFinishCatchUp(previous) {
        const from = previous ?? addDays(get().today, -CATCH_UP_DAYS);
        await (await repositories()).meta.setCatchUpFrom(from);
        set({ catchUpFrom: from });
      },

      async snoozeReview() {
        const { today, reviewSnoozedOn: previous } = get();
        await (await repositories()).meta.setReviewSnoozedOn(today);
        set({ reviewSnoozedOn: today });
        return previous;
      },

      async undoSnoozeReview(previous) {
        await (await repositories()).meta.setReviewSnoozedOn(previous);
        set({ reviewSnoozedOn: previous });
      },

      async moveInReview(id, target) {
        const change = await get().moveInBox(id, target);
        if (!change) return null;
        const reviewDate = currentReviewDate(get().today, get().settings);
        const previous = get().reviewMoves;
        const cardIds = previous?.reviewDate === reviewDate ? previous.cardIds : [];
        const reviewMoves = { reviewDate, cardIds: [...cardIds, id] };
        await (await repositories()).meta.setReviewMoves(reviewMoves);
        set({ reviewMoves });
        return change;
      },

      async undoMoveInReview(change) {
        await get().undoMoveInBox(change);
        const previous = get().reviewMoves;
        if (!previous) return;
        const at = previous.cardIds.lastIndexOf(change.before.id);
        if (at < 0) return;
        const reviewMoves = {
          reviewDate: previous.reviewDate,
          cardIds: previous.cardIds.filter((_, i) => i !== at),
        };
        await (await repositories()).meta.setReviewMoves(reviewMoves);
        set({ reviewMoves });
      },

      async completeReview() {
        const { cards, categories, today, settings, reviewDoneOn, reviewMoves } = get();
        const review = pendingReview({ cards, categories, today, settings, reviewDoneOn });
        if (!review) return null;
        const moved = new Set(
          reviewMoves?.reviewDate === review.reviewDate ? reviewMoves.cardIds : [],
        );
        const outcome = finishReview(review.sections, moved, review.reviewDate, { clock, newId });
        const r = await repositories();
        await r.cards.saveMany(outcome.cards);
        await r.completions.saveMany(outcome.records);
        await r.meta.setReviewDoneOn(review.reviewDate);
        await r.meta.setReviewMoves(null);
        let next = get().cards;
        for (const card of outcome.cards) next = upsert(next, card);
        set({
          cards: next,
          ...loadedRecords(outcome.records, []),
          reviewDoneOn: review.reviewDate,
          reviewMoves: null,
        });
        const skippedIds = new Set(outcome.records.map((rec) => rec.cardId));
        const skipped = outcome.cards.filter((card) => skippedIds.has(card.id));
        const hardToStart: Card[] = [];
        for (const card of skipped) {
          if (await get().askIfHardToStart(card.id)) {
            hardToStart.push(get().cards.find((c) => c.id === card.id) ?? card);
          }
        }
        return {
          reviewDate: review.reviewDate,
          skipped,
          kept: outcome.cards.length,
          moved: moved.size,
          hardToStart,
        };
      },

      async askIfHardToStart(id) {
        const card = get().cards.find((c) => c.id === id);
        const nudge = get().settings.hardToStart;
        if (!card || !nudge.ask) return false;
        const kind = kindOf(card.categoryId, get().categories);
        if (kind !== 'oneTime' && kind !== 'recurring') return false;
        const r = await repositories();
        const records = await r.completions.forCard(id);
        if (!looksHardToStart(card, kind, records, nudge.afterSkips)) return false;
        const asked = askedHardToStart(card, { clock });
        await r.cards.save(asked);
        set({ cards: upsert(get().cards, asked) });
        return true;
      },

      async breakIntoSteps(id, steps) {
        const { cards, categories, today, settings } = get();
        const before = cards.find((c) => c.id === id);
        if (!before) return null;
        const kind = kindOf(before.categoryId, categories) ?? 'oneTime';
        const result = breakIntoSteps(before, kind, steps, today, settings, { clock, newId });
        if (result.steps.length === 0) return null;
        await (await repositories()).cards.change([result.original, ...result.steps], []);
        let next = get().cards;
        for (const card of [result.original, ...result.steps]) next = upsert(next, card);
        set({ cards: next });
        return { before, after: result.original, steps: result.steps };
      },

      async undoBreakIntoSteps({ before, steps }) {
        const gone = steps.map((s) => s.id);
        await (await repositories()).cards.change([before], gone);
        set({ cards: upsert(get().cards, before).filter((c) => !gone.includes(c.id)) });
      },

      async finishFirstRun(mode) {
        const settings: Settings = { ...get().settings, mode, firstRunDone: true };
        await (await repositories()).settings.save(settings);
        set({ settings });
      },

      newDraft(categoryId = 'oneTime') {
        return createCard({ categoryId }, { clock, newId });
      },

      followUpDraft: null,
      startFollowUp(id) {
        const original = get().cards.find((c) => c.id === id);
        if (!original) return false;
        set({ followUpDraft: makeFollowUp(original, get().today, { clock, newId }) });
        return true;
      },
      clearFollowUpDraft() {
        if (get().followUpDraft !== null) set({ followUpDraft: null });
      },

      async saveDraft(card) {
        const kind = kindOf(card.categoryId, get().categories) ?? 'oneTime';
        // A project filed behind the scenes (D-121) stays in Someday if its date is cleared.
        const placed =
          kind === 'project' &&
          card.status === 'active' &&
          card.tabId === null &&
          card.dueDate === null
            ? { ...card, tabId: 'someday' }
            : card;
        await saveWithSubtasks(placed, kind, toLocalDate(clock.now()));
      },

      async fileDraft(card) {
        return store(
          (kind, today, settings) => fileNewCard(card, kind, today, settings, { clock }),
          card,
        );
      },

      async fileDraftIn(card, tabId) {
        return store(
          (kind, today, settings) => fileNewCardIn(card, kind, tabId, today, settings, { clock }),
          card,
        );
      },

      async fileDraftInRoutine(card, choice) {
        return storeInRoutine(
          (kind, today, settings) =>
            fileNewCardInRoutine(card, kind, choice, get().routines, today, settings, {
              clock,
              newId,
            }),
          card,
        );
      },

      async saveEdits(card, routine = 'keep') {
        const before = get().cards.find((c) => c.id === card.id) ?? card;
        return storeInRoutine(
          (kind, today, settings) =>
            saveCardEditsInRoutine(before, card, kind, routine, get().routines, today, settings, {
              clock,
              newId,
            }),
          card,
        );
      },

      async saveRoutine(routine) {
        await (await repositories()).routines.save(routine);
        const listed = new Set(routine.cardIds);
        set({
          routines: withRoutines(get().routines, [routine], []),
          cards: get().cards.map((c) =>
            listed.has(c.id)
              ? c.routineId === routine.id
                ? c
                : { ...c, routineId: routine.id }
              : c.routineId === routine.id
                ? { ...c, routineId: null }
                : c,
          ),
        });
      },

      async renameRoutine(id, name) {
        const routine = get().routines.find((r) => r.id === id);
        if (!routine) return null;
        const result = renameRoutine(routine, name, get().routines, { clock });
        if (result.ok) await get().saveRoutine(result.routine);
        return result;
      },

      async moveRoutineItem(id, cardId, index) {
        const routine = get().routines.find((r) => r.id === id);
        if (!routine) return;
        const next = moveItem(routine, cardId, index, { clock });
        if (next !== routine) await get().saveRoutine(next);
      },

      async deleteRoutine(id) {
        const routine = get().routines.find((r) => r.id === id);
        if (!routine) return null;
        await (await repositories()).routines.delete(id);
        set({
          routines: get().routines.filter((r) => r.id !== id),
          cards: get().cards.map((c) => (c.routineId === id ? { ...c, routineId: null } : c)),
        });
        return routine;
      },

      async addStarterPack(id, choices) {
        const { today, settings } = get();
        const added = buildPack(starterPack(id), choices, today, settings, { clock, newId });
        if (added.cards.length + added.routines.length + added.zones.length === 0) return null;
        await (await repositories()).packs.add(added);
        set({
          cards: [...get().cards, ...added.cards],
          routines: withRoutines(get().routines, added.routines, []),
          zones: [...get().zones, ...added.zones],
        });
        return added;
      },

      async undoStarterPack(added) {
        await (await repositories()).packs.remove(added);
        const cards = new Set(added.cards.map((c) => c.id));
        const routines = new Set(added.routines.map((r) => r.id));
        const zones = new Set(added.zones.map((z) => z.id));
        set({
          cards: get().cards.filter((c) => !cards.has(c.id)),
          routines: get().routines.filter((r) => !routines.has(r.id)),
          zones: get().zones.filter((z) => !zones.has(z.id)),
          todayRecords: get().todayRecords.filter((r) => !cards.has(r.cardId)),
        });
      },

      createZone(name) {
        const zone = createZone({ name }, { clock, newId });
        set({ zones: [...get().zones, zone] });
        return { zone, saved: writeZone((r) => r.zones.save(zone)) };
      },

      updateZone(id, change) {
        const zone = get().zones.find((z) => z.id === id);
        if (!zone) return Promise.resolve();
        const next = change(zone, { clock });
        if (next === zone) return Promise.resolve();
        set({ zones: get().zones.map((z) => (z.id === id ? next : z)) });
        return writeZone(async (r) => {
          // The latest version, so changes made while this one waited are kept.
          const latest = get().zones.find((z) => z.id === id);
          if (latest && zoneProblems(latest).length === 0) await r.zones.save(latest);
        });
      },

      addTaskToZone(zoneId, title) {
        let added: { id: string } | null = null;
        void get().updateZone(zoneId, (zone) => {
          const result = addZoneTask(zone, title, { clock, newId });
          added = { id: result.task.id };
          return result.zone;
        });
        return added;
      },

      async followZoneTask(zoneId, taskId) {
        const zone = get().zones.find((z) => z.id === zoneId);
        const task = zone?.tasks.find((t) => t.id === taskId);
        const card = task?.cardId ? get().cards.find((c) => c.id === task.cardId) : undefined;
        if (!zone || !task || !card) return;
        const renamed = followTaskTitle(card, task.title, { clock });
        if (!renamed) return;
        set({ cards: upsert(get().cards, renamed) });
        await writeZone((r) =>
          r.zones.saveWithCards(get().zones.find((z) => z.id === zoneId) ?? zone, [renamed]),
        );
      },

      async removeTaskFromZone(zoneId, taskId) {
        const zone = get().zones.find((z) => z.id === zoneId);
        if (!zone) return null;
        const { zone: next, removed } = removeZoneTask(zone, taskId, { clock });
        if (!removed) return null;
        const cardBefore = removed.task.cardId
          ? (get().cards.find((c) => c.id === removed.task.cardId) ?? null)
          : null;
        const freed = cardBefore && unlinkFromZone(cardBefore, { clock });
        set({
          zones: get().zones.map((z) => (z.id === zoneId ? next : z)),
          ...(freed ? { cards: upsert(get().cards, freed) } : {}),
        });
        await writeZone((r) => r.zones.saveWithCards(next, freed ? [freed] : []));
        return { zoneId, removed, cardBefore };
      },

      async undoRemoveZoneTask({ zoneId, removed, cardBefore }) {
        const zone = get().zones.find((z) => z.id === zoneId);
        if (!zone) return;
        // The card comes back into the zone if it is still there; if it was deleted
        // meanwhile, the task comes back without one.
        const current = cardBefore && get().cards.find((c) => c.id === cardBefore.id);
        const relinked = current ? { ...current, zoneId: cardBefore.zoneId } : null;
        const task = cardBefore && !current ? { ...removed.task, cardId: null } : removed.task;
        const back = restoreZoneTask(zone, { ...removed, task }, { clock });
        set({
          zones: get().zones.map((z) => (z.id === zoneId ? back : z)),
          ...(relinked ? { cards: upsert(get().cards, relinked) } : {}),
        });
        await writeZone((r) => r.zones.saveWithCards(back, relinked ? [relinked] : []));
      },

      async deleteZone(id) {
        const zone = get().zones.find((z) => z.id === id);
        if (!zone) return null;
        const cardsBefore = get().cards.filter((c) => c.zoneId === id);
        const freed = cardsBefore.map((c) => unlinkFromZone(c, { clock }));
        set({
          zones: get().zones.filter((z) => z.id !== id),
          cards: freed.reduce(upsert, get().cards),
        });
        await writeZone((r) => r.zones.deleteWithCards(id, freed));
        return { zone, cardsBefore };
      },

      async undoDeleteZone({ zone, cardsBefore }) {
        const present = new Set(get().cards.map((c) => c.id));
        const relinked = cardsBefore
          .filter((c) => present.has(c.id))
          .map((c) => ({ ...(get().cards.find((x) => x.id === c.id) ?? c), zoneId: zone.id }));
        set({ zones: [...get().zones, zone], cards: relinked.reduce(upsert, get().cards) });
        await writeZone((r) => r.zones.saveWithCards(zone, relinked));
      },

      draftZoneCards(zoneId) {
        const zone = get().zones.find((z) => z.id === zoneId);
        if (!zone) return [];
        return draftZoneCardsFor(zone, new Set(get().cards.map((c) => c.id)), { clock, newId });
      },

      async fileZoneCards(zoneId, drafts, choices) {
        const zone = get().zones.find((z) => z.id === zoneId);
        if (!zone || drafts.length === 0) return null;
        const { today, settings } = get();
        const cards = fileZoneCardsFor(drafts, choices, today, settings, { clock });
        const linked = linkZoneCards(zone, drafts, cards, { clock });
        await writeZone((r) => r.zones.saveWithCards(linked, cards));
        set({
          zones: get().zones.map((z) => (z.id === zoneId ? linked : z)),
          cards: cards.reduce(upsert, get().cards),
        });
        return { zoneId, cardIds: cards.map((c) => c.id) };
      },

      async undoFileZoneCards({ zoneId, cardIds }) {
        const gone = new Set(cardIds);
        // Deleting the cards also clears them from their tasks in the database.
        await writeZone((r) => r.cards.change([], cardIds));
        set({
          cards: get().cards.filter((c) => !gone.has(c.id)),
          zones: get().zones.map((z) =>
            z.id !== zoneId
              ? z
              : {
                  ...z,
                  tasks: z.tasks.map((t) =>
                    t.cardId !== null && gone.has(t.cardId) ? { ...t, cardId: null } : t,
                  ),
                },
          ),
        });
      },

      async addToRoutine(routineId, title) {
        const routine = get().routines.find((r) => r.id === routineId);
        if (!routine) throw new Error(`No routine ${routineId}`);
        const { cards, categories } = get();
        // A custom daily category stays: the new item matches the others.
        const first = cards.find((c) => c.id === routine.cardIds[0]);
        const categoryId =
          first && kindOf(first.categoryId, categories) === 'daily' ? first.categoryId : 'daily';
        return storeInRoutine(
          (_kind, today, settings) =>
            addItemToRoutine(title, routine, categoryId, get().routines, today, settings, {
              clock,
              newId,
            }),
          { ...get().newDraft(categoryId) },
        );
      },

      async removeFromRoutine(cardId) {
        const card = get().cards.find((c) => c.id === cardId);
        const routine = get().routines.find((r) => r.id === card?.routineId);
        if (!card || !routine) return null;
        const move = moveToRoutine(card, null, get().routines, { clock, newId });
        await (await repositories()).routines.saveCardIn(move.card, move);
        set({
          cards: upsert(get().cards, move.card),
          routines: withRoutines(get().routines, move.save, move.remove),
        });
        return routine;
      },

      async deleteCard(id) {
        // Read from the database, not the store: a save may have landed there just now.
        const r = await repositories();
        const card = (await r.cards.get(id)) ?? get().cards.find((c) => c.id === id);
        if (!card) return null;
        const records = await r.completions.forCard(id);
        const routine = get().routines.find((x) => x.cardIds.includes(id));
        // The routine without the card; one left with no cards goes too (as in moveToRoutine).
        const move = moveToRoutine(card, null, routine ? [routine] : [], { clock, newId });
        // A project's subtask cards go with it; a subtask card's line leaves its project (D-117).
        const subtasks = await Promise.all(
          (await r.cards.inProject(id)).map(async (c) => ({
            card: c,
            records: await r.completions.forCard(c.id),
          })),
        );
        const project = get().cards.find((c) => c.id === card.projectId);
        const projectAfter = project && withoutSubtask(project, card, { clock });
        const changed = projectAfter && projectAfter !== project ? [projectAfter] : [];
        const gone = [id, ...subtasks.map((x) => x.card.id)];
        await r.cards.change(changed, gone);
        for (const removed of move.remove) await r.routines.delete(removed.id);
        recordsVersion += 1;
        const metricsRecords = Object.fromEntries(
          Object.entries(get().metricsRecords).filter(([cardId]) => !gone.includes(cardId)),
        );
        set({
          cards: withCards(changed, gone),
          routines: withRoutines(
            get().routines,
            // As the database has it: only the cards changed.
            routine && move.left ? [{ ...routine, cardIds: move.left.cardIds }] : [],
            move.remove,
          ),
          metricsRecords,
        });
        return {
          card,
          records,
          ...(routine && { routine }),
          ...(subtasks.length > 0 && { subtasks }),
          ...(changed.length > 0 && project && { project }),
        };
      },

      bulkMove(ids, target, pause = new Set()) {
        return bulk(ids, async (card, kind, today) => {
          const settings = get().settings;
          const result = moveForBulk(
            card,
            kind,
            target,
            today,
            settings,
            { clock },
            pause.has(card.id),
          );
          if ('left' in result) return result.left;
          await saveBulk(result.card, today);
          return null;
        });
      },

      bulkArchive(ids) {
        return bulk(ids, async (card, _kind, today) => {
          const after = archiveForBulk(card, today, get().settings, { clock });
          if (!after) return 'unchanged';
          await saveBulk(after, today);
          return null;
        });
      },

      bulkRestore(ids) {
        return bulk(ids, async (card, kind, today) => {
          const after = restoreForBulk(card, kind, today, get().settings, { clock });
          if (!after) return 'unchanged';
          await saveBulk(after, today);
          return null;
        });
      },

      bulkRetype(ids, categoryId, rules = {}) {
        return bulk(ids, async (card) => {
          const result = await storeInRoutine(
            (_kind, today, settings) => {
              const retyped = retypeForBulk({
                card,
                categoryId,
                categories: get().categories,
                rule: rules[card.id] ?? null,
                routines: get().routines,
                today,
                settings,
                ctx: { clock, newId },
              });
              return retyped ?? { ok: false, problems: [] };
            },
            { ...card, categoryId },
          );
          return result.ok ? null : 'unchanged';
        });
      },

      bulkColor(ids, color) {
        return bulk(ids, async (card, _kind, today) => {
          const after = colorForBulk(card, color, { clock });
          if (!after) return 'unchanged';
          await saveBulk(after, today);
          return null;
        });
      },

      bulkMetrics(ids, choice) {
        return bulk(ids, async (card, kind, today) => {
          const after = metricsForBulk(card, kind, choice, { clock });
          if (typeof after === 'string') return after;
          await saveBulk(after, today);
          return null;
        });
      },

      async undoBulk({ cardsBefore, cardsCreated, routinesBefore, routinesCreated }) {
        const r = await repositories();
        await r.cards.change(cardsBefore, cardsCreated);
        for (const routine of routinesBefore) await r.routines.save(routine);
        for (const id of routinesCreated) await r.routines.delete(id);
        const restored = routinesBefore.map((x) => x.id);
        set({
          cards: withCards(cardsBefore, cardsCreated),
          routines: [
            ...get().routines.filter(
              (x) => !restored.includes(x.id) && !routinesCreated.includes(x.id),
            ),
            ...routinesBefore,
          ],
        });
      },

      async deleteAll(ids) {
        const deleted: DeletedCard[] = [];
        for (const id of ids) {
          // A subtask card deleted with its project earlier in the list is already gone.
          const gone = await get().deleteCard(id);
          if (gone) deleted.push(gone);
        }
        return deleted;
      },

      async restoreAll(deleted) {
        // Last deleted first, so each card comes back to things as they were when it went.
        for (const one of [...deleted].reverse()) await get().restoreCard(one);
      },

      async tickSubtask(projectId, lineId, checked) {
        const project = get().cards.find((c) => c.id === projectId);
        if (!project?.details.some((b) => b.id === lineId && b.type === 'checklist')) return;
        const ticked = {
          ...touch(project, clock),
          details: setChecked(project.details, lineId, checked),
        };
        await saveWithSubtasks(ticked, 'project', get().today);
      },

      async scheduleSubtask(cardId, target) {
        const { cards, settings, today } = get();
        const before = cards.find((c) => c.id === cardId);
        if (before?.projectId == null) return null;
        const after = scheduleSubtask(before, target, today, settings, { clock });
        await (await repositories()).cards.save(after);
        set({ cards: upsert(get().cards, after) });
        return { before, after };
      },

      async scheduleWhileWriting(project, lineId, target) {
        const { categories, settings } = get();
        const kind = kindOf(project.categoryId, categories) ?? 'oneTime';
        const today = toLocalDate(clock.now());
        let filed = project;
        if (project.status === 'draft') {
          const result = fileNewCard(project, kind, today, settings, { clock });
          if (!result.ok) return result;
          filed = result.card;
        }
        const saved = await saveWithSubtasks(filed, kind, today);
        const line = saved.details.find(
          (b): b is ChecklistItem => b.type === 'checklist' && b.id === lineId,
        );
        const change = line ? await get().scheduleSubtask(subtaskId(line), target) : null;
        return { ok: true, project: saved, change };
      },

      async undoScheduleSubtask({ before }) {
        await (await repositories()).cards.save(before);
        set({ cards: upsert(get().cards, before) });
      },

      completeOnTable(id) {
        return act(id, true, (card, kind, today) =>
          completeCard(card, kind, today, { clock, newId }),
        );
      },

      completeInBox(id) {
        return act(
          id,
          true,
          (card, kind, today) => completeCard(card, kind, today, { clock, newId }),
          true,
        );
      },

      async moveInBox(id, target) {
        const { cards, settings, today } = get();
        const before = cards.find((c) => c.id === id);
        if (!before) return null;
        const kind = kindOf(before.categoryId, get().categories) ?? 'oneTime';
        // A paused card is paused till the new day, or resumes (D-139); a recurring card is
        // pulled to an earlier day (part 7.1, D-102); others are filed.
        const after = activePause(before, today)
          ? pauseCard(before, kind, target, today, settings, { clock })
          : kind === 'recurring' && settings.mode === 'broad'
            ? moveRepeatingInBox(before, target, today, settings, { clock })
            : kind === 'recurring'
              ? pullCard(before, target, today, settings, { clock })
              : fileCard(before, target, today, settings, { clock });
        await (await repositories()).cards.save(after);
        set({ cards: upsert(get().cards, after) });
        return { before, after };
      },

      async resumeCard(id) {
        const before = get().cards.find((c) => c.id === id);
        const today = toLocalDate(clock.now());
        if (!before || !activePause(before, today)) return null;
        const kind = kindOf(before.categoryId, get().categories) ?? 'oneTime';
        const after = resumeCard(before, kind, today, { clock });
        await (await repositories()).cards.save(after);
        set({ cards: upsert(get().cards, after), today });
        return { before, after };
      },

      async undoMoveInBox({ before }) {
        await (await repositories()).cards.save(before);
        set({ cards: upsert(get().cards, before) });
      },

      skipOnTable(id) {
        return act(id, false, (card, kind, today) => skipCard(card, kind, today, { clock, newId }));
      },

      moveOnTable(id, target) {
        return act(id, false, (card, kind, today) =>
          moveFromToday(card, kind, target, today, get().settings, { clock, newId }),
        );
      },

      async undoOnTable({ before, records, removed }) {
        const r = await repositories();
        await r.cards.save(before);
        await Promise.all(records.map((rec) => r.completions.delete(rec.id)));
        await r.completions.saveMany(removed);
        const table = tableAfterUndo(get().table, before.id);
        await r.meta.setTodayTable(table);
        set({ cards: upsert(get().cards, before), ...loadedRecords(removed, records), table });
        await followProject(before);
      },

      async completeAllOnTable(ids) {
        const outcomes: TableOutcome[] = [];
        for (const id of ids) {
          const outcome = await get().completeOnTable(id);
          if (outcome) outcomes.push(outcome);
        }
        return outcomes;
      },

      async skipAllOnTable(ids) {
        const outcomes: TableOutcome[] = [];
        for (const id of ids) {
          const outcome = await get().skipOnTable(id);
          if (outcome) outcomes.push(outcome);
        }
        return outcomes;
      },

      async undoAllOnTable(outcomes) {
        for (const outcome of [...outcomes].reverse()) await get().undoOnTable(outcome);
      },

      async putBackOnTable(id) {
        const previous = get().table;
        const finished = previous.finished[id];
        const before = get().cards.find((c) => c.id === id);
        if (!finished || !before) return null;
        const after = putBackCard(before, finished.before, { clock });
        const r = await repositories();
        // The records the tap added, as far as they are still there.
        const deleted = (
          await Promise.all(
            [...new Set(finished.added.map((rec) => rec.date))].map((date) =>
              r.completions.forCardOn(id, date),
            ),
          )
        )
          .flat()
          .filter((rec) => finished.added.some((added) => added.id === rec.id));
        await Promise.all(deleted.map((rec) => r.completions.delete(rec.id)));
        // The ones it replaced come back, unless that day has another answer by now.
        const answered = await Promise.all(
          finished.replaced.map((rec) => r.completions.forCardOn(id, rec.date)),
        );
        const restored = finished.replaced.filter((_, i) => (answered[i] ?? []).length === 0);
        await r.completions.saveMany(restored);
        await r.cards.save(after);
        const table = tableAfterPutBack(get().table, id);
        await r.meta.setTodayTable(table);
        set({ cards: upsert(get().cards, after), ...loadedRecords(restored, deleted), table });
        await followProject(after);
        return { before, after, deleted, restored, table: previous };
      },

      async undoPutBack({ before, deleted, restored, table: previous }) {
        const r = await repositories();
        await r.cards.save(before);
        await Promise.all(restored.map((rec) => r.completions.delete(rec.id)));
        await r.completions.saveMany(deleted);
        const table = tableAfterUndoPutBack(get().table, previous, before.id);
        await r.meta.setTodayTable(table);
        set({ cards: upsert(get().cards, before), ...loadedRecords(deleted, restored), table });
        await followProject(before);
      },

      async arrangeOnTable(id, part, index) {
        const { settings, categories, cards, todayRecords, table, today, routines } = get();
        const view = todayView(settings, categories, cards, todayRecords, table, today, routines);
        const items = tableItems(view.entries, categories, table.placed);
        if (!items.some((item) => item.id === id)) return;
        const result = applyArrangement(arrange(items, id, part, index), {
          cards,
          routines,
          categories,
          table,
          clock,
        });
        // Shown at once, so the card lands where it was dropped.
        set({
          cards: withCards(result.cards),
          routines: withRoutines(routines, result.routines, []),
          table: result.table,
        });
        await (await repositories()).meta.arrangeToday(result.cards, result.routines, result.table);
      },

      async condense() {
        const table = condenseTable(get().table);
        await (await repositories()).meta.setTodayTable(table);
        set({ table });
      },

      async updateSettings(changes) {
        // Shown at once, so a checkbox or a color doesn't lag behind the write.
        const before = get().settings;
        const settings: Settings = { ...before, ...changes };
        set({ settings });
        const r = await repositories();
        await r.settings.save(settings);
        // A new week start can reach back further: load the records this week now needs.
        if (settings.weekStartsOn !== before.weekStartsOn && get().status === 'ready') {
          const { today } = get();
          const version = recordsVersion;
          const periodRecords = await r.completions.between(
            periodRecordsFrom(today, settings.weekStartsOn),
            addDays(today, -1),
          );
          if (version === recordsVersion) set({ periodRecords });
        }
      },

      planModeSwitch(mode) {
        const { cards, settings, today } = get();
        return modeSwitch({ cards, from: settings, to: mode, today }, { clock });
      },

      async switchMode(mode) {
        const { settings } = get();
        if (mode === settings.mode) return null;
        const plan = get().planModeSwitch(mode);
        const after = plan.moves.map((m) => m.after);
        const r = await repositories();
        if (after.length > 0) await r.cards.saveMany(after);
        set({ cards: withCards(after) });
        await get().updateSettings({ mode });
        return { from: settings.mode, to: mode, before: plan.moves.map((m) => m.before), after };
      },

      async undoModeSwitch({ from, before }) {
        const r = await repositories();
        if (before.length > 0) await r.cards.saveMany(before);
        set({ cards: withCards(before) });
        await get().updateSettings({ mode: from });
      },

      async addCategory(input) {
        const result = newCategory(input, get().categories, { clock, newId });
        if (!result.ok) return result;
        await (await repositories()).categories.save(result.category);
        set({ categories: [...get().categories, result.category] });
        return result;
      },

      async editCategory(id, changes) {
        const { categories } = get();
        const category = categories.find((c) => c.id === id);
        if (!category) return { ok: false, problem: 'nameRequired' };
        const result = editCategory(category, changes, categories, { clock, newId });
        if (!result.ok) return result;
        // Shown at once, like the other settings (a color chip mustn't lag).
        set({ categories: get().categories.map((c) => (c.id === id ? result.category : c)) });
        await (await repositories()).categories.save(result.category);
        return result;
      },

      async deleteCategory(id, toId) {
        const { categories } = get();
        const category = categories.find((c) => c.id === id);
        const to = categories.find((c) => c.id === toId);
        if (!category || !to || category.builtIn || to.kind !== category.kind) return null;
        const updatedAt = timestamp(clock);
        const cards = await (
          await repositories()
        ).categories.deleteMovingCards(id, toId, updatedAt);
        const moved = new Map(cards.map((c) => [c.id, { ...c, categoryId: toId, updatedAt }]));
        set({
          categories: get().categories.filter((c) => c.id !== id),
          cards: get().cards.map((c) => moved.get(c.id) ?? c),
        });
        return { category, to, cards };
      },

      lastExported: null,

      storage: null,

      async keepStorage() {
        const result = await keepStorage(storage);
        set({ storage: result });
        return result;
      },

      async exportData() {
        const r = await repositories();
        const backup = await r.backup.export(clock);
        await r.meta.setLastExported(backup.exportedAt);
        set({ lastExported: backup.exportedAt });
        return {
          fileName: `digital-tickler-backup-${toLocalDate(clock.now())}.json`,
          json: backupToJson(backup),
        };
      },

      readBackup: (text) => parseBackup(text),

      async importData(text) {
        const r = await repositories();
        const ctx = { clock, newId };
        const parsed = parseBackup(text);
        if (!parsed.ok) return parsed;
        const snapshot = await r.backup.snapshot(clock);
        const result = await r.backup.replace(text, ctx);
        if (!result.ok) return result;
        recordsVersion += 1;
        await startDay();
        return { ok: true, cards: result.counts.cards, exportedAt: parsed.exportedAt, snapshot };
      },

      async undoImport(snapshot) {
        await (await repositories()).backup.restore(snapshot, { clock, newId });
        recordsVersion += 1;
        await startDay();
      },

      async undoDeleteCategory({ category, cards }) {
        await (await repositories()).categories.restore(category, cards);
        const back = new Map(cards.map((c) => [c.id, c]));
        set({
          categories: [...get().categories.filter((c) => c.id !== category.id), category].sort(
            (a, b) => a.order - b.order,
          ),
          cards: get().cards.map((c) => back.get(c.id) ?? c),
        });
      },

      async restoreCard({ card, records, routine, subtasks = [], project }) {
        const r = await repositories();
        // Back in its routine, in its old place (the routine comes back if it was removed).
        const current = routine && get().routines.find((x) => x.id === routine.id);
        const back = routine && {
          ...routine,
          ...current,
          cardIds: placeBack(routine.cardIds, current?.cardIds ?? [], card.id),
        };
        if (back) await r.routines.saveCardIn(card, { save: [back], remove: [] });
        else await r.cards.save({ ...card, routineId: null });
        // A project's subtask cards, and a subtask card's line on its project (D-117).
        const others = [...subtasks.map((x) => x.card), ...(project ? [project] : [])];
        if (others.length > 0) await r.cards.saveMany(others);
        const allRecords = [...records, ...subtasks.flatMap((x) => x.records)];
        if (allRecords.length > 0) await r.completions.saveMany(allRecords);
        set({
          cards: withCards([back ? card : { ...card, routineId: null }, ...others]),
          routines: back ? withRoutines(get().routines, [back], []) : get().routines,
          ...loadedRecords(allRecords, []),
        });
      },
    };
  });
}

/** The routines with some saved (added or replaced) and some removed. */
function withRoutines(
  routines: readonly Routine[],
  save: readonly Routine[],
  remove: readonly Routine[],
): Routine[] {
  const gone = new Set(remove.map((r) => r.id));
  let next = routines.filter((r) => !gone.has(r.id));
  for (const routine of save) {
    next = next.some((r) => r.id === routine.id)
      ? next.map((r) => (r.id === routine.id ? routine : r))
      : [...next, routine];
  }
  return next;
}

/**
 * The card's id put back among `now` (a routine's cards) where it was in `before`: after
 * the card that came before it there, or first.
 */
function placeBack(before: readonly string[], now: readonly string[], id: string): string[] {
  const rest = now.filter((x) => x !== id);
  const at = before.indexOf(id);
  const after = before
    .slice(0, Math.max(at, 0))
    .reverse()
    .find((x) => rest.includes(x));
  const index = after === undefined ? 0 : rest.indexOf(after) + 1;
  return [...rest.slice(0, index), id, ...rest.slice(index)];
}

/**
 * What changed between two lists of the store's items (immutable, so a changed item is a
 * new object): the ones changed or removed, as they were, and the ids of new ones.
 */
function diff<T extends { id: string }>(before: readonly T[], after: readonly T[]) {
  const now = new Map(after.map((x) => [x.id, x]));
  const was = new Set(before.map((x) => x.id));
  return {
    old: before.filter((x) => now.get(x.id) !== x),
    created: after.filter((x) => !was.has(x.id)).map((x) => x.id),
  };
}

function upsert(cards: readonly Card[], card: Card): Card[] {
  const index = cards.findIndex((c) => c.id === card.id);
  return index < 0 ? [...cards, card] : cards.map((c, i) => (i === index ? card : c));
}
