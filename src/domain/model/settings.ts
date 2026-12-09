/** App-wide settings, stored as one record (WL 4, 5, 7.5, 8.1, 8.9). */
import { dayPartNamesValid, defaultDayPartNames, type DayPartNames } from './dayPart';
import { metricsOverrideProblems, type MetricsSettings } from './metrics';
import { isHexColor, isWholeNumberAtLeast, problem, type Problem } from './problem';
import { isWeekday, type Weekday } from './recurrence';
import { isModeId, type ModeId, type TabColorId } from './tab';

/** Version of the stored data shape. Bump it with a migration in `src/data` (part 2.5). */
export const SCHEMA_VERSION = 13;

export const FONT_SCALE_MIN = 0.75;
export const FONT_SCALE_MAX = 2;

/** The range Settings offers for cards on one screen (part 7.3a). Stored values only need ≥ 1. */
export const CARDS_PER_VIEW_MIN = 4;
export const CARDS_PER_VIEW_MAX = 16;

/**
 * Text size on routine cards (WL 8.2; one setting for all routines, D-108): the same as the
 * card text size (`asCards`, the default since D-148), or a size of their own.
 */
export const ROUTINE_TEXT_SIZES = ['asCards', 'small', 'medium', 'large'] as const;
export type RoutineTextSize = (typeof ROUTINE_TEXT_SIZES)[number];

/**
 * The "hard to start" question (WL 8.10, part 9.4, D-171): whether it's asked, and after how
 * many skips since the card was last done or last asked about.
 */
export interface HardToStartSettings {
  ask: boolean;
  afterSkips: number;
}

/** The range Settings offers for "Ask after N skips" (part 9.4). Stored values only need ≥ 1. */
export const HARD_TO_START_SKIPS_MIN = 2;
export const HARD_TO_START_SKIPS_MAX = 10;
export const HARD_TO_START_SKIPS_DEFAULT = 3;

/** How an opened folder shows its cards: card faces or a compact list (part 6.4). */
export const FOLDER_VIEWS = ['cards', 'list'] as const;
export type FolderView = (typeof FOLDER_VIEWS)[number];

export interface Settings {
  schemaVersion: number;
  mode: ModeId;
  /** Days+Seasons mode: also show Jan–Dec tabs (WL 6.5; off by default, D-053). */
  showMonthTabs: boolean;
  weekStartsOn: Weekday;
  /** Day of the weekly review (WL 8.9; Sunday by default). */
  reviewDay: Weekday;
  /** Cards visible at once on the Today view (WL 8.1; default 8). */
  cardsPerView: number;
  /** Close up the gaps left by completed cards automatically (WL 8.5; off by default). */
  autoCondense: boolean;
  /** Card text size multiplier (WL 8.2). */
  fontScale: number;
  /** Item text size on routine cards (WL 8.2; medium by default, D-108). */
  routineTextSize: RoutineTextSize;
  /** How an opened folder in the card box shows its cards (part 6.4; card faces by default). */
  folderView: FolderView;
  /** How the Cards page shows every card: a list (default) or a grid of card faces (part 7.2a). */
  cardsView: FolderView;
  /** Handwritten card font (D-034; off by default). */
  handwriting: boolean;
  /** Tab colors the user changed; missing = theme default. Category colors live on categories. */
  tabColors: Partial<Record<TabColorId, string>>;
  metrics: MetricsSettings;
  /** The "hard to start" nudge (part 9.4, D-171; on, after 3 skips, by default). */
  hardToStart: HardToStartSettings;
  /** What the Today table's three areas are called (part 11.4, D-182). */
  dayPartNames: DayPartNames;
  /**
   * Choose a card's area without dragging: a row in the tapped folder menu, the card
   * editor and the routine screen (part 11.4c, D-186; off by default).
   */
  dayPartChoices: boolean;
  /** The first-run mode chooser has been completed (part 3.1). */
  firstRunDone: boolean;
}

export function defaultSettings(): Settings {
  return {
    schemaVersion: SCHEMA_VERSION,
    mode: 'daysSeasons',
    showMonthTabs: false,
    weekStartsOn: 0,
    reviewDay: 0,
    cardsPerView: 8,
    autoCondense: false,
    fontScale: 1,
    routineTextSize: 'asCards',
    folderView: 'cards',
    cardsView: 'list',
    handwriting: false,
    tabColors: {},
    metrics: {
      enabled: true,
      resetInterval: 'auto',
      completeColor: null,
      skipColor: null,
      display: 'ratio',
    },
    hardToStart: { ask: true, afterSkips: HARD_TO_START_SKIPS_DEFAULT },
    dayPartNames: defaultDayPartNames(),
    dayPartChoices: false,
    firstRunDone: false,
  };
}

export type SettingsProblemCode =
  | 'invalidMode'
  | 'invalidWeekStart'
  | 'invalidReviewDay'
  | 'invalidCardsPerView'
  | 'invalidFontScale'
  | 'invalidColor'
  | 'invalidResetInterval'
  | 'invalidMetricsDisplay'
  | 'invalidRoutineTextSize'
  | 'invalidFolderView'
  | 'invalidCardsView'
  | 'invalidHardToStart'
  | 'invalidDayPartNames'
  | 'invalidDayPartChoices';

export function settingsProblems(settings: Settings): Problem<SettingsProblemCode>[] {
  const problems: Problem<SettingsProblemCode>[] = [];
  if (!isModeId(settings.mode)) problems.push(problem('invalidMode', 'mode'));
  if (!isWeekday(settings.weekStartsOn)) problems.push(problem('invalidWeekStart', 'weekStartsOn'));
  if (!isWeekday(settings.reviewDay)) problems.push(problem('invalidReviewDay', 'reviewDay'));
  if (!isWholeNumberAtLeast(settings.cardsPerView, 1)) {
    problems.push(problem('invalidCardsPerView', 'cardsPerView'));
  }
  if (!(settings.fontScale >= FONT_SCALE_MIN && settings.fontScale <= FONT_SCALE_MAX)) {
    problems.push(problem('invalidFontScale', 'fontScale'));
  }
  if (!(ROUTINE_TEXT_SIZES as readonly string[]).includes(settings.routineTextSize)) {
    problems.push(problem('invalidRoutineTextSize', 'routineTextSize'));
  }
  if (!(FOLDER_VIEWS as readonly string[]).includes(settings.folderView)) {
    problems.push(problem('invalidFolderView', 'folderView'));
  }
  if (!(FOLDER_VIEWS as readonly string[]).includes(settings.cardsView)) {
    problems.push(problem('invalidCardsView', 'cardsView'));
  }
  const nudge = settings.hardToStart as Partial<HardToStartSettings> | null | undefined;
  if (typeof nudge?.ask !== 'boolean' || !isWholeNumberAtLeast(nudge.afterSkips ?? 0, 1)) {
    problems.push(problem('invalidHardToStart', 'hardToStart'));
  }
  if (!dayPartNamesValid(settings.dayPartNames)) {
    problems.push(problem('invalidDayPartNames', 'dayPartNames'));
  }
  if (typeof settings.dayPartChoices !== 'boolean') {
    problems.push(problem('invalidDayPartChoices', 'dayPartChoices'));
  }
  for (const [id, color] of Object.entries(settings.tabColors)) {
    if (!isHexColor(color)) problems.push(problem('invalidColor', `tabColors.${id}`));
  }
  problems.push(...metricsOverrideProblems(settings.metrics));
  return problems;
}
