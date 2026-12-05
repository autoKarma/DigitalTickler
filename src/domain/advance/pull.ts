/**
 * Pulling a recurring card to an earlier day (part 7.1, D-102). From a later folder, a
 * recurring card can be dropped on an earlier day tab, today's included, with no skip. It
 * remembers the occurrence it was pulled from (`pulledFrom`):
 * - done on the earlier day, the completion counts on that occurrence (`actOnRecurring`);
 * - skipped there, or left unmarked when the day ends, it goes back to that occurrence with
 *   no skip and no blank (`skipCard`, `rollover`).
 */
import type { Card } from '../model/card';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { Tab } from '../model/tab';
import { tabLayout, type TabSettings } from '../tabs/engine';
import type { FileTarget } from './actions';

/** The occurrence a recurring card stands for: the one it was pulled from, or its due day. */
export function occurrenceOf(card: Card): LocalDate | null {
  return card.pulledFrom ?? card.dueDate;
}

/**
 * The day tabs a recurring card can be pulled to, in date order: tabs for a single day, from
 * today's up to the day before its occurrence, leaving out the one it is on now.
 */
export function pullTabs(card: Card, today: LocalDate, settings: TabSettings): Tab[] {
  const occurrence = occurrenceOf(card);
  if (!card.recurrence || occurrence === null) return [];
  const layout = tabLayout(today, settings);
  const current = card.dueDate === null ? null : layout.tabFor(card.dueDate);
  const day = (tab: Tab) => {
    const range = layout.ranges.get(tab.id);
    return range && range.end === range.start ? range.start : null;
  };
  return layout.tabs
    .filter((tab) => {
      const date = day(tab);
      return date !== null && date >= today && date < occurrence && tab.id !== current;
    })
    .sort((a, b) => ((day(a) ?? '') < (day(b) ?? '') ? -1 : 1));
}

/** The day a pull target stands for: the date, or a single-day tab's day. */
function pullDate(target: FileTarget, today: LocalDate, settings: TabSettings): LocalDate {
  if ('date' in target) return target.date;
  const range = tabLayout(today, settings).ranges.get(target.tabId);
  if (!range || range.end !== range.start) {
    throw new RangeError(`A card can only be pulled onto a day tab, not ${target.tabId}`);
  }
  return range.start;
}

/**
 * Pulls a recurring card to an earlier day (today or later, before its occurrence). Pulled
 * again, it keeps the occurrence it was first pulled from. Records nothing.
 */
export function pullCard(
  card: Card,
  target: FileTarget,
  today: LocalDate,
  settings: TabSettings,
  ctx: Pick<ModelContext, 'clock'>,
): Card {
  const occurrence = occurrenceOf(card);
  if (!card.recurrence || occurrence === null) {
    throw new RangeError(`Only a recurring card with a date can be pulled (${card.id})`);
  }
  const date = pullDate(target, today, settings);
  if (date < today || date >= occurrence) {
    throw new RangeError(`A card can only be pulled to a day from today to before ${occurrence}`);
  }
  return {
    ...card,
    dueDate: date,
    tabId: null,
    pulledFrom: occurrence,
    movedFrom: null,
    updatedAt: timestamp(ctx.clock),
  };
}

/** A pulled card back on the occurrence it was pulled from (skipped there, or the day ended). */
export function unpull(card: Card, ctx: Pick<ModelContext, 'clock'>): Card {
  if (card.pulledFrom === null) return card;
  return { ...card, dueDate: card.pulledFrom, pulledFrom: null, updatedAt: timestamp(ctx.clock) };
}
