import type { LocalDate } from '../model/localDate';
import type { Settings } from '../model/settings';
import type { ModeId, Tab, TabId } from '../model/tab';

/** The settings the tab engine reads. */
export type TabSettings = Pick<Settings, 'mode' | 'weekStartsOn' | 'showMonthTabs'>;

/** Inclusive date range; `end: null` = open-ended (Someday). */
export interface DateRange {
  start: LocalDate;
  end: LocalDate | null;
}

/**
 * A mode is a tab layout: its tabs, and the dates each tab stands for on a given day.
 * Tabs with a null range only hold cards filed by hand (Archive, for example).
 * Non-null ranges never overlap, and together they cover every date from today on.
 */
export interface ModeDefinition {
  id: ModeId;
  tabs(settings: TabSettings): Tab[];
  ranges(today: LocalDate, settings: TabSettings): Map<TabId, DateRange | null>;
}
