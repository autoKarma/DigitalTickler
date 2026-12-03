import type { CategoryId, ModeId, TabColorId } from '@domain/model';
import { tabsForMode } from '@domain/tabs';
import type { CardBoxSection } from '@ui/MiniCardBox/MiniCardBox';

export interface ModeOption {
  id: ModeId;
  name: string;
  /** Where it sits on the scale from general to granular (D-071). */
  detail: string;
  description: string;
  available: boolean;
  /** The dividers of a sample box, front to back, for the preview. */
  sampleTabs: readonly CardBoxSection[];
}

function divider(id: string, label: string, colorId: TabColorId | CategoryId): CardBoxSection {
  return { id, label, colorId, cards: [] };
}

const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

/** Daily yellow (the Idea card color), Weekly blue (future tab), Monthly warm white (the One-time card color); D-072. */
const BROAD_TABS = [
  divider('daily', 'Daily', 'idea'),
  divider('weekly', 'Weekly', 'future'),
  divider('monthly', 'Monthly', 'oneTime'),
];

/** The real Days + Seasons tabs with the default settings, without Archive. */
const DAYS_SEASONS_TABS = tabsForMode({
  mode: 'daysSeasons',
  weekStartsOn: 0,
  showMonthTabs: false,
})
  .filter((tab) => tab.colorId !== 'archive')
  .map((tab) => divider(tab.id, tab.label, tab.colorId));

/** Days 1–31 (pink) and the twelve months (blue). */
const CLASSIC_TABS = [
  ...Array.from({ length: 31 }, (_, i) => divider(`d${String(i + 1)}`, String(i + 1), 'day')),
  ...MONTHS.map((month) => divider(month.toLowerCase(), month, 'future')),
];

/**
 * The three card-box layouts (WL 4), from the most general to the most granular (D-071).
 * Only Days + Seasons exists until Phase 10.
 */
export const MODE_OPTIONS: readonly ModeOption[] = [
  {
    id: 'broad',
    name: 'Daily / Weekly / Monthly',
    detail: 'simplest',
    description: 'Three broad tabs for a simpler box.',
    available: false,
    sampleTabs: BROAD_TABS,
  },
  {
    id: 'daysSeasons',
    name: 'Days + Seasons',
    detail: 'balanced',
    description:
      'A tab for each day of the coming week, then Next week, This month, Next month, the four seasons and Someday.',
    available: true,
    sampleTabs: DAYS_SEASONS_TABS,
  },
  {
    id: 'classic',
    name: 'Classic tickler',
    detail: 'most detailed',
    description: 'Tabs 1 to 31 for the days of the month, plus the twelve months.',
    available: false,
    sampleTabs: CLASSIC_TABS,
  },
];
