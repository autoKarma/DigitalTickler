/**
 * Where a card is today (D-061, D-062). Dated cards go by their date (part 2.2); undated
 * cards stay in the tab they were filed in (a bucket) until the user or a bucket rule moves
 * them. Daily cards, overdue cards and skipped one-time cards waiting for a new tab or date
 * are on today's tab.
 */
import type { Card } from '../model/card';
import type { CardKind } from '../model/category';
import type { LocalDate } from '../model/localDate';
import type { ModeId, TabId } from '../model/tab';
import { addMonths, parts, seasonOf, startOfMonth } from '../tabs/dates';
import { MONTH_TAB_IDS } from '../tabs/daysSeasons';
import { homeTab } from './frequency';
import { activePause } from './pause';
import type { TabLayout } from '../tabs/engine';

/** The tab the card is behind today, or null if it is not in the box (draft, done, unfiled). */
export function placeCard(
  card: Card,
  kind: CardKind,
  today: LocalDate,
  layout: TabLayout,
): TabId | null {
  if (card.status === 'archived') return 'archive';
  if (card.status !== 'active') return null;
  // A paused daily card waits on its day, or behind its folder (D-136).
  if (kind === 'daily' && activePause(card, today)) {
    return card.dueDate !== null ? layout.tabFor(card.dueDate) : shownTab(card.tabId, layout);
  }
  if (kind === 'daily' || card.needsReschedule) return layout.tabFor(today);
  // Daily / Weekly / Monthly (D-173): a repeating card waits behind its home until its day.
  if (layout.mode === 'broad' && kind === 'recurring' && card.dueDate !== null) {
    if (card.dueDate <= today) return layout.tabFor(today);
    return homeTab(card) ?? layout.tabFor(card.dueDate);
  }
  if (card.dueDate !== null) return layout.tabFor(card.dueDate);
  return shownTab(card.tabId, layout);
}

/**
 * The tab a bucket card shows behind. A card filed behind a month tab while the Jan–Dec tabs
 * are turned off shows behind the season holding that month; it keeps its month, so it goes
 * back when they are turned on again (D-145).
 */
function shownTab(tabId: TabId | null, layout: TabLayout): TabId | null {
  if (tabId === null || layout.ranges.has(tabId)) return tabId;
  const index = (MONTH_TAB_IDS as readonly string[]).indexOf(tabId);
  return index < 0 ? tabId : seasonOf(index + 1);
}

function monthTabTarget(tabId: TabId, filedOn: LocalDate): LocalDate | null {
  const index = (MONTH_TAB_IDS as readonly string[]).indexOf(tabId);
  if (index < 0) return null;
  // The first start of that month after the month the card was filed in.
  const filedMonth = startOfMonth(filedOn);
  const ahead = (index + 1 - parts(filedMonth).month + 12) % 12 || 12;
  return addMonths(filedMonth, ahead);
}

/**
 * Bucket rules for undated cards (WL 8.9.4; D-062): a Next month card becomes a This month
 * card when that month starts; a month-tab card becomes Next month a month before, and
 * This month when it starts. Other tabs never move on their own. Returns the card itself
 * when nothing changes.
 *
 * In Classic (D-172), a month-tab card waits there until its month starts, then comes to
 * today's tab to be put behind a day, as cards are sorted from a paper month tab.
 */
export function advanceBucket(card: Card, today: LocalDate, mode: ModeId = 'daysSeasons'): Card {
  if (
    card.status !== 'active' ||
    card.dueDate !== null ||
    card.tabId === null ||
    card.filedOn === null
  ) {
    return card;
  }
  // Nothing moves on its own in Daily / Weekly / Monthly (D-173).
  if (mode === 'broad') return card;
  if (mode === 'classic') {
    if (card.needsReschedule) return card;
    const target = monthTabTarget(card.tabId, card.filedOn);
    return target !== null && today >= target ? { ...card, needsReschedule: true } : card;
  }
  let target: LocalDate | null;
  if (card.tabId === 'nextMonth') target = addMonths(startOfMonth(card.filedOn), 1);
  else target = monthTabTarget(card.tabId, card.filedOn);
  if (target === null) return card;

  let tabId: TabId = card.tabId;
  if (today >= target) tabId = 'thisMonth';
  else if (card.tabId !== 'nextMonth' && today >= addMonths(target, -1)) tabId = 'nextMonth';
  return tabId === card.tabId ? card : { ...card, tabId, filedOn: today };
}
