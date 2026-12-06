/**
 * "Create cards" on a zone page, and the review that follows (part 8.3, D-164; WL 7.11.5–6).
 *
 * Every task without a card gets a draft card: its title, the zone, the zone's color, and a
 * type and schedule from its frequency (Daily → a daily card; Weekly and Monthly → a
 * recurring card, every week or every month). The review shows the drafts in sections by
 * where they will start: Today (daily), This week (weekly) and This month (monthly), each
 * with a switch to Tomorrow / Next week / Next month. Until the user moves one, a weekly
 * card repeats on the last day of its week and a monthly card on the last day of the month
 * (D-164). A card the user puts in a folder starts there instead. Nothing is saved until
 * File (`fileZoneCards`).
 */
import type { Card } from '../model/card';
import { createCard } from '../model/card';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { RecurrenceRule } from '../model/recurrence';
import type { ZoneFrequency, Zone, ZoneTask } from '../model/zone';
import { isFilled } from '../model/problem';
import {
  addDays,
  addMonths,
  endOfMonth,
  parts,
  startOfMonth,
  startOfWeek,
  weekdayOf,
} from '../tabs/dates';
import { dateRangeForTab, type TabSettings } from '../tabs/engine';
import type { FileTarget } from '../advance/actions';
import { fileNewCard } from '../advance/fileNew';
import { pauseCard } from '../advance/pause';

export type ReviewSectionId = 'today' | 'week' | 'month';

/** The review's sections, in order, with the frequency each one holds. */
export const REVIEW_SECTIONS: readonly { id: ReviewSectionId; frequency: ZoneFrequency }[] = [
  { id: 'today', frequency: 'daily' },
  { id: 'week', frequency: 'weekly' },
  { id: 'month', frequency: 'monthly' },
];

const SECTION_OF: Record<ZoneFrequency, ReviewSectionId> = {
  daily: 'today',
  weekly: 'week',
  monthly: 'month',
};

export function sectionOf(frequency: ZoneFrequency): ReviewSectionId {
  return SECTION_OF[frequency];
}

/** A card waiting in the review: not saved yet. */
export interface ZoneCardDraft {
  taskId: string;
  frequency: ZoneFrequency;
  /** A draft card: title, type, zone and the zone's color. */
  card: Card;
}

/**
 * The tasks "Create cards" makes cards for: they have text and no card, or their card is
 * gone (`cardIds`: the ids of the cards that exist).
 */
export function tasksWithoutCards(zone: Zone, cardIds: ReadonlySet<string>): ZoneTask[] {
  return zone.tasks.filter(
    (t) => isFilled(t.title) && (t.cardId === null || !cardIds.has(t.cardId)),
  );
}

/** One draft card per task without a card, in the zone's order. */
export function draftZoneCards(
  zone: Zone,
  cardIds: ReadonlySet<string>,
  ctx: ModelContext,
): ZoneCardDraft[] {
  return tasksWithoutCards(zone, cardIds).map((task) => ({
    taskId: task.id,
    frequency: task.frequency,
    card: createCard(
      {
        title: task.title.trim(),
        categoryId: task.frequency === 'daily' ? 'daily' : 'recurring',
        zoneId: zone.id,
        color: zone.color,
      },
      ctx,
    ),
  }));
}

/** For each section, whether the user switched it to Tomorrow / Next week / Next month. */
export type SectionLater = Record<ReviewSectionId, boolean>;

export const NOTHING_LATER: SectionLater = { today: false, week: false, month: false };

/**
 * The day a section's cards start (D-164): today or tomorrow; the last day of this week or
 * next week; the last day of this month or next month.
 */
export function sectionStart(
  section: ReviewSectionId,
  later: boolean,
  today: LocalDate,
  settings: Pick<TabSettings, 'weekStartsOn'>,
): LocalDate {
  if (section === 'today') return later ? addDays(today, 1) : today;
  if (section === 'week') {
    return addDays(startOfWeek(today, settings.weekStartsOn), later ? 13 : 6);
  }
  return endOfMonth(later ? addMonths(startOfMonth(today), 1) : today);
}

/**
 * The day a card the user put in a folder starts: the date picked; for a folder, its first
 * day for a daily card and its last day for a repeating one, as the sections do. Null when
 * the folder has no dates (Someday).
 */
export function targetStart(
  frequency: ZoneFrequency,
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
): LocalDate | null {
  if ('date' in target) return target.date;
  if (target.tabId === 'someday') return null;
  const range = dateRangeForTab(target.tabId, today, settings);
  if (!range) return null;
  return frequency === 'daily' || range.end === null ? range.start : range.end;
}

/** Every week on the start's weekday, or every month on its date (the last day stays last). */
export function zoneRule(
  frequency: 'weekly' | 'monthly',
  start: LocalDate,
  settings: Pick<TabSettings, 'weekStartsOn'>,
): RecurrenceRule {
  if (frequency === 'weekly') {
    return {
      freq: 'weekly',
      interval: 1,
      byWeekday: [weekdayOf(start)],
      weekStart: settings.weekStartsOn,
      start,
      end: { type: 'never' },
    };
  }
  const day = start === endOfMonth(start) ? 31 : parts(start).day;
  return {
    freq: 'monthly',
    interval: 1,
    monthly: { by: 'dayOfMonth', day },
    start,
    end: { type: 'never' },
  };
}

/** What the user chose on the review screen. */
export interface ReviewChoices {
  later: SectionLater;
  /** Cards put in a folder or on a date, by task id. */
  moved: ReadonlyMap<string, FileTarget>;
}

/** The day a draft will start with these choices; null = it waits in Someday. */
export function draftStart(
  draft: ZoneCardDraft,
  choices: ReviewChoices,
  today: LocalDate,
  settings: TabSettings,
): LocalDate | null {
  const target = choices.moved.get(draft.taskId);
  if (target) return targetStart(draft.frequency, target, today, settings);
  const section = sectionOf(draft.frequency);
  return sectionStart(section, choices.later[section], today, settings);
}

/**
 * File: every draft becomes a card in the box (D-164). A daily card starting later than
 * today is paused until then, so it doesn't start with skips; a repeating card is dated
 * with its first day. A card put in Someday waits there, paused, until it is moved to a day.
 */
export function fileZoneCards(
  drafts: readonly ZoneCardDraft[],
  choices: ReviewChoices,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): Card[] {
  return drafts.map((draft) => {
    const start = draftStart(draft, choices, today, settings);
    const kind = draft.frequency === 'daily' ? 'daily' : 'recurring';
    const ruleStart =
      start ??
      sectionStart(
        sectionOf(draft.frequency),
        choices.later[sectionOf(draft.frequency)],
        today,
        settings,
      );
    const card: Card =
      draft.frequency === 'daily'
        ? draft.card
        : { ...draft.card, recurrence: zoneRule(draft.frequency, ruleStart, settings) };
    const filed = fileNewCard(card, kind, today, settings, ctx);
    // A zone card always has a title and, if repeating, a valid rule from today on.
    if (!filed.ok) throw new Error(`Can't file the card for task ${draft.taskId}`);
    if (start === null)
      return pauseCard(filed.card, kind, { tabId: 'someday' }, today, settings, ctx);
    if (kind === 'daily' && start > today) {
      return pauseCard(filed.card, kind, { date: start }, today, settings, ctx);
    }
    return filed.card;
  });
}

/** Links each task to its new card (`cards` in the same order as `drafts`). */
export function linkZoneCards(
  zone: Zone,
  drafts: readonly ZoneCardDraft[],
  cards: readonly Card[],
  ctx: Pick<ModelContext, 'clock'>,
): Zone {
  const links = new Map(drafts.map((draft, i) => [draft.taskId, cards[i]?.id ?? null]));
  return {
    ...zone,
    tasks: zone.tasks.map((t) => {
      const cardId = links.get(t.id);
      return cardId ? { ...t, cardId } : t;
    }),
    updatedAt: timestamp(ctx.clock),
  };
}
