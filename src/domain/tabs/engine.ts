/** The tab engine: mode-independent lookups over a mode's tab layout (D-005). */
import type { LocalDate } from '../model/localDate';
import type { ModeId, Tab, TabId } from '../model/tab';
import { broadMode } from './broad';
import { classicMode } from './classic';
import { daysSeasonsMode } from './daysSeasons';
import type { DateRange, ModeDefinition, TabSettings } from './modeTypes';

export type { DateRange, ModeDefinition, TabSettings } from './modeTypes';

const MODES: Record<ModeId, ModeDefinition> = {
  daysSeasons: daysSeasonsMode,
  classic: classicMode,
  broad: broadMode,
};

function modeFor(settings: TabSettings): ModeDefinition {
  return MODES[settings.mode];
}

export function tabsForMode(settings: TabSettings): Tab[] {
  return modeFor(settings).tabs(settings);
}

export function findTab(tabId: TabId, settings: TabSettings): Tab | undefined {
  return tabsForMode(settings).find((t) => t.id === tabId);
}

export interface TabLayout {
  /** The mode the layout is for. */
  mode: ModeId;
  tabs: Tab[];
  /** Dates per tab for this day; null = filed by hand only. */
  ranges: Map<TabId, DateRange | null>;
  /** The tab a card due on `date` belongs in. Past dates go to today's tab. */
  tabFor(date: LocalDate): TabId;
}

/** Computes the layout once for a day, for filing many cards. */
export function tabLayout(today: LocalDate, settings: TabSettings): TabLayout {
  const mode = modeFor(settings);
  const ranges = mode.ranges(today, settings);
  const dated = [...ranges].filter((entry): entry is [TabId, DateRange] => entry[1] !== null);
  const owner = (date: LocalDate): TabId => {
    const hit = dated.find(([, r]) => r.start <= date && (r.end === null || date <= r.end));
    // Ranges cover every date from today on (property-tested), so a hit always exists.
    return hit ? hit[0] : 'someday';
  };
  const todayTab = owner(today);
  return {
    mode: settings.mode,
    tabs: mode.tabs(settings),
    ranges,
    tabFor: (date) => (date < today ? todayTab : owner(date)),
  };
}

export function tabForDate(date: LocalDate, today: LocalDate, settings: TabSettings): TabId {
  return tabLayout(today, settings).tabFor(date);
}

export function dateRangeForTab(
  tabId: TabId,
  today: LocalDate,
  settings: TabSettings,
): DateRange | null {
  return modeFor(settings).ranges(today, settings).get(tabId) ?? null;
}
