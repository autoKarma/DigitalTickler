/**
 * The Daily / Weekly / Monthly mode (WL 4.3; D-173).
 *
 * Front to back: Daily (yellow), Weekly (blue), Monthly (white), Someday (blue), Archive
 * (purple). The tabs sort cards by how often they happen, not by date: a Weekly or Monthly
 * card lives behind its tab, and comes to Today only when the user pulls it there, or on its
 * day when it has a schedule (placement, D-173). Daily is the Today table.
 *
 * The engine still needs every date to have a tab (for a dated one-time card, say), so the
 * tabs also stand for dates, given today (T):
 * - Daily: T. Past dates: Daily too.
 * - Weekly: T+1 … T+7.
 * - Monthly: T+8 … the same date next month.
 * - Someday: after that.
 */
import type { LocalDate } from '../model/localDate';
import type { Tab, TabId } from '../model/tab';
import { addDays, addMonths } from './dates';
import type { DateRange, ModeDefinition } from './modeTypes';

/** The tabs a repeating card can live behind in this mode: its frequency (D-173). */
export const FREQUENCY_TAB_IDS = ['weekly', 'monthly'] as const;
export type FrequencyTabId = (typeof FREQUENCY_TAB_IDS)[number];

export function isFrequencyTab(tabId: TabId | null): tabId is FrequencyTabId {
  return (FREQUENCY_TAB_IDS as readonly (TabId | null)[]).includes(tabId);
}

const TABS: Tab[] = [
  { id: 'daily', label: 'Daily', abbreviation: 'Day', colorId: 'daily', order: 0 },
  { id: 'weekly', label: 'Weekly', abbreviation: 'Wk', colorId: 'weekly', order: 1 },
  { id: 'monthly', label: 'Monthly', abbreviation: 'Mo', colorId: 'monthly', order: 2 },
  { id: 'someday', label: 'Someday', abbreviation: 'Smdy', colorId: 'future', order: 3 },
  { id: 'archive', label: 'Archive', abbreviation: 'Arch', colorId: 'archive', order: 4 },
];

function tabs(): Tab[] {
  return TABS.map((tab) => ({ ...tab }));
}

function ranges(today: LocalDate): Map<TabId, DateRange | null> {
  const monthEnd = addMonths(today, 1);
  return new Map<TabId, DateRange | null>([
    ['daily', { start: today, end: today }],
    ['weekly', { start: addDays(today, 1), end: addDays(today, 7) }],
    ['monthly', { start: addDays(today, 8), end: monthEnd }],
    ['someday', { start: addDays(monthEnd, 1), end: null }],
    ['archive', null],
  ]);
}

export const broadMode: ModeDefinition = { id: 'broad', tabs, ranges };
