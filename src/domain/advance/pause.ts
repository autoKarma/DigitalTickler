/**
 * Pausing a daily or recurring card by moving it (part 7.2c, D-136, D-139). Moved to a day
 * (a date, or a folder with dates), it is paused until that day, then back on its schedule;
 * moved to an undated folder (Someday), until it is moved to a day. Paused days are left out
 * of its metrics and catch-up. Moved to today or earlier, a paused card resumes.
 */
import type { Card, Pause } from '../model/card';
import type { CardKind } from '../model/category';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import { nextOccurrence } from '../recurrence/occurrences';
import { dateRangeForTab, type TabSettings } from '../tabs/engine';
import { fileCard, type FileTarget } from './actions';

/** The pause the card is in today, or null. */
export function activePause(card: Pick<Card, 'pauses'>, today: LocalDate): Pause | null {
  const last = card.pauses.at(-1);
  return last && (last.until === null || last.until > today) ? last : null;
}

/** The card was paused on this day. */
export function isPausedOn(card: Pick<Card, 'pauses'>, date: LocalDate): boolean {
  return card.pauses.some((p) => p.from <= date && (p.until === null || date < p.until));
}

/** The day a card moved to `target` is back: its date, its folder's first day, or none. */
export function pauseDate(
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
): LocalDate | null {
  if ('date' in target) return target.date;
  // Someday's dates only start where the other folders end: it has no day to come back on.
  if (target.tabId === 'someday') return null;
  return dateRangeForTab(target.tabId, today, settings)?.start ?? null;
}

/** Ends the card's pause today (one that started today is taken away). */
export function endPause(card: Card, today: LocalDate): Card {
  const open = activePause(card, today);
  if (!open) return card;
  const before = card.pauses.slice(0, -1);
  return { ...card, pauses: open.from >= today ? before : [...before, { ...open, until: today }] };
}

/**
 * Pauses a daily or recurring card until the day it is moved to (or, in an undated folder,
 * until it is moved to a day). A card paused already keeps when its pause started. Moved to
 * today or earlier, it resumes; to the Archive, it is archived.
 */
export function pauseCard(
  card: Card,
  kind: CardKind,
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): Card {
  if ('tabId' in target && target.tabId === 'archive') {
    return fileCard(card, target, today, settings, ctx);
  }
  const date = pauseDate(target, today, settings);
  if (date !== null && date <= today) return resumeCard(card, kind, today, ctx);
  const open = activePause(card, today);
  const before = open ? card.pauses.slice(0, -1) : card.pauses;
  return {
    ...card,
    status: 'active',
    doneAt: null,
    pauses: [...before, { from: open?.from ?? today, until: date }],
    dueDate: date,
    tabId: date === null && 'tabId' in target ? target.tabId : null,
    movedFrom: null,
    pulledFrom: null,
    needsReschedule: false,
    reviewKeptOn: null,
    updatedAt: timestamp(ctx.clock),
  };
}

/**
 * Back on its schedule from today: a daily card on Today, a recurring card on its next date
 * (done, if its schedule has ended). A card that isn't paused only gets that placement.
 */
export function resumeCard(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  ctx: Pick<ModelContext, 'clock'>,
): Card {
  const now = timestamp(ctx.clock);
  const base: Card = {
    ...endPause(card, today),
    tabId: null,
    movedFrom: null,
    pulledFrom: null,
    updatedAt: now,
  };
  if (kind !== 'recurring') return { ...base, status: 'active', doneAt: null, dueDate: null };
  const next = card.recurrence && nextOccurrence(card.recurrence, today, { inclusive: true });
  return next
    ? { ...base, status: 'active', doneAt: null, dueDate: next }
    : { ...base, status: 'done', doneAt: now, dueDate: null };
}
