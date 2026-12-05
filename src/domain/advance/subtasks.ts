/**
 * Project subtasks (WL 7.7.5.4, reshaped by D-117). A project's checklist is its subtask
 * list. Every filled line is backed by a one-time card, "[Project]: [subtask]", that travels
 * with the project (no tab, no date) until the user schedules it. These pure functions keep
 * the cards in step with the lines, and the lines with the cards.
 */
import type { Card, ChecklistItem, DetailBlock } from '../model/card';
import { createCard, touch } from '../model/card';
import type { CardKind } from '../model/category';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { Tab } from '../model/tab';
import { findTab, tabForDate, type TabSettings } from '../tabs';
import { tabLayout } from '../tabs/engine';
import { fileCard, type FileTarget } from './actions';
import { menuTabs } from './today';

/** Subtask cards are plain one-time cards. */
export const SUBTASK_CATEGORY = 'oneTime';

export function subtaskTitle(projectTitle: string, text: string): string {
  return `${projectTitle.trim()}: ${text.trim()}`;
}

/**
 * The id of a line's card. It follows from the line, so an older copy of the project (one
 * the editor still holds, without the link) finds the same card instead of making another.
 */
export function subtaskId(item: ChecklistItem): string {
  return item.subtaskCardId ?? `subtask-${item.id}`;
}

export interface SubtaskSync {
  /** The project with its lines linked to their cards (the same object if unchanged). */
  project: Card;
  /** Subtask cards to create or update (only the changed ones). */
  save: Card[];
  /** Ids of subtask cards to delete. */
  remove: string[];
}

const filled = (item: ChecklistItem) => item.text.trim() !== '';

/**
 * Brings a project's subtask cards in step with its checklist: a card for every filled line
 * (named after the project and the line, done when the line is ticked, a draft while the
 * project is one), none for the rest. A card that is no longer a project keeps no subtask
 * cards. `subtasks` are the cards that belong to the project now.
 */
export function syncSubtasks(
  project: Card,
  kind: CardKind,
  subtasks: readonly Card[],
  today: LocalDate,
  ctx: ModelContext,
): SubtaskSync {
  const isProject = kind === 'project';
  const byId = new Map(subtasks.map((c) => [c.id, c]));
  const save: Card[] = [];
  const kept = new Set<string>();

  const details = project.details.map((block): DetailBlock => {
    if (block.type !== 'checklist') return block;
    if (!isProject || !filled(block)) {
      return block.subtaskCardId === null ? block : { ...block, subtaskCardId: null };
    }
    const id = subtaskId(block);
    kept.add(id);
    const next = cardFor(project, block, byId.get(id), id, today, ctx);
    if (next) save.push(next);
    return block.subtaskCardId === id ? block : { ...block, subtaskCardId: id };
  });
  const changed = details.some((block, i) => block !== project.details[i]);

  return {
    project: changed ? { ...project, details } : project,
    save,
    remove: subtasks.filter((c) => !kept.has(c.id)).map((c) => c.id),
  };
}

/** The line's card as it should be, or null when the existing one is already right. */
function cardFor(
  project: Card,
  item: ChecklistItem,
  existing: Card | undefined,
  id: string,
  today: LocalDate,
  ctx: ModelContext,
): Card | null {
  const title = subtaskTitle(project.title, item.text);
  const status = project.status === 'draft' ? 'draft' : item.checked ? 'done' : 'active';
  if (!existing) {
    return {
      ...createCard(
        {
          categoryId: SUBTASK_CATEGORY,
          title,
          projectId: project.id,
          status,
          filedOn: status === 'draft' ? null : today,
          doneAt: status === 'done' ? project.updatedAt : null,
        },
        ctx,
      ),
      id,
    };
  }
  if (existing.title === title && existing.status === status && existing.projectId === project.id) {
    return null;
  }
  const now = touch(existing, ctx.clock);
  return {
    ...now,
    title,
    status,
    projectId: project.id,
    filedOn: status === 'draft' ? existing.filedOn : (existing.filedOn ?? today),
    doneAt: status === 'done' ? (existing.doneAt ?? now.updatedAt) : null,
  };
}

/**
 * A subtask card changed somewhere else: finished or re-opened (e.g. on Today), or renamed in
 * its own editor. Its line on the project follows: ticked when the card is done, and named
 * after the card's title without the "[Project]: " part. Returns the same project when
 * nothing changes.
 */
export function followSubtask(
  project: Card,
  subtask: Card,
  ctx: Pick<ModelContext, 'clock'>,
): Card {
  const line = project.details.find(
    (b): b is ChecklistItem => b.type === 'checklist' && b.subtaskCardId === subtask.id,
  );
  if (!line) return project;
  const checked = subtask.status === 'done';
  const prefix = `${project.title.trim()}:`;
  const title = subtask.title.trim();
  const text = title.startsWith(prefix) ? title.slice(prefix.length).trim() : title;
  const renamed = text !== '' && text !== line.text.trim();
  if (line.checked === checked && !renamed) return project;
  const next = { ...line, checked, text: renamed ? text : line.text };
  return {
    ...touch(project, ctx.clock),
    details: project.details.map((b) => (b === line ? next : b)),
  };
}

/** A subtask card was deleted: its line goes from the project. */
export function withoutSubtask(
  project: Card,
  subtask: Card,
  ctx: Pick<ModelContext, 'clock'>,
): Card {
  const details = project.details.filter(
    (b) => b.type !== 'checklist' || b.subtaskCardId !== subtask.id,
  );
  if (details.length === project.details.length) return project;
  return { ...touch(project, ctx.clock), details };
}

/**
 * Where a subtask card is scheduled, for the abbreviation beside its line: the tab of its
 * date, or the tab it is filed in. Null while it travels with the project, or once done.
 */
export function subtaskPlace(card: Card, today: LocalDate, settings: TabSettings): Tab | null {
  if (card.status === 'done') return null;
  const tabId = card.dueDate !== null ? tabForDate(card.dueDate, today, settings) : card.tabId;
  return tabId === null ? null : (findTab(tabId, settings) ?? null);
}

export interface ProjectLine {
  line: ChecklistItem;
  /** The line's subtask card; missing for a line saved before its card was made. */
  card: Card | undefined;
  /** Where the card is scheduled (see `subtaskPlace`). */
  place: Tab | null;
}

/** The project card's subtask list (6.2b): its filled lines, open ones first (D-120), with their cards. */
export function projectLines(
  project: Card,
  subtasks: readonly Card[],
  today: LocalDate,
  settings: TabSettings,
): ProjectLine[] {
  const byId = new Map(subtasks.map((c) => [c.id, c]));
  const lines = project.details.filter(
    (b): b is ChecklistItem => b.type === 'checklist' && filled(b),
  );
  // Open subtasks first, ticked ones below them, each in the project's order (D-120).
  return [...lines.filter((l) => !l.checked), ...lines.filter((l) => l.checked)].map((line) => {
    const card = byId.get(subtaskId(line));
    return { line, card, place: card ? subtaskPlace(card, today, settings) : null };
  });
}

/** Where a subtask can be scheduled: a folder or date, or back with its project (D-121). */
export type SubtaskTarget = FileTarget | 'project';

/**
 * Schedules a subtask card (6.3a): behind a folder or on a date, like filing any one-time
 * card, or back to travelling with its project (no tab, no date). A draft stays a draft:
 * its project is still being written. Archive is not offered (`subtaskMenuTabs`).
 */
export function scheduleSubtask(
  card: Card,
  target: SubtaskTarget,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): Card {
  if (target === 'project') {
    return {
      ...card,
      tabId: null,
      dueDate: null,
      movedFrom: null,
      needsReschedule: false,
      updatedAt: timestamp(ctx.clock),
    };
  }
  return { ...fileCard(card, target, today, settings, ctx), status: card.status };
}

/**
 * The folders a subtask can be scheduled into: today's tab first (a subtask can be done
 * today), then the ones a one-time card can be moved to from Today (`menuTabs`).
 */
export function subtaskMenuTabs(today: LocalDate, settings: TabSettings): Tab[] {
  const todayTab = findTab(tabLayout(today, settings).tabFor(today), settings);
  const rest = menuTabs('oneTime', today, settings);
  return todayTab ? [todayTab, ...rest] : rest;
}
