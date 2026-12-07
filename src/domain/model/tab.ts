/**
 * Tab dividers (WL 6). The concrete tabs of each mode come from the tab engine (part 2.2);
 * this file holds the shared shape.
 */
export const TAB_COLOR_IDS = ['day', 'daily', 'weekly', 'monthly', 'future', 'archive'] as const;
/**
 * Tab color families: pink day tabs, blue future tabs, purple archive (WL 5), and the
 * Daily (yellow), Weekly (blue) and Monthly (white) tabs of the Daily / Weekly / Monthly
 * mode (D-174).
 */
export type TabColorId = (typeof TAB_COLOR_IDS)[number];

export const MODE_IDS = ['daysSeasons', 'classic', 'broad'] as const;
/** The three card-box layouts (WL 4): Days+Seasons, Classic 1–31, Daily/Weekly/Monthly. */
export type ModeId = (typeof MODE_IDS)[number];

/** Stable tab id within a mode, e.g. `mon`, `nextWeek`, `spring`, `someday`, `archive`. */
export type TabId = string;

export interface Tab {
  id: TabId;
  label: string;
  /** Short form shown next to project subtasks (WL 7.7.5.4), e.g. "Mon", "NxWk". */
  abbreviation: string;
  colorId: TabColorId;
  /** Front-to-back position in the box. */
  order: number;
}

export function isTabColorId(value: unknown): value is TabColorId {
  return (TAB_COLOR_IDS as readonly unknown[]).includes(value);
}

export function isModeId(value: unknown): value is ModeId {
  return (MODE_IDS as readonly unknown[]).includes(value);
}
