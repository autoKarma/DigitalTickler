/**
 * The weekly review's selection and outcome rules (WL 8.9; D-062, D-063, D-167).
 *
 * Shown every review: Next week and This month. When a month starts within the coming
 * week (after the review day, up to 7 days on): Next month and that month's season too.
 * Left where they are: undated Next week cards get a skip; undated This month cards get a
 * skip at the month's last review. One review gives a card at most one skip, and missed
 * reviews give none.
 *
 * Classic has no Next week tab (D-172): the review shows the day tabs for 7–13 days after
 * the review day, and next month's tab when that month starts within the coming week.
 * Daily / Weekly / Monthly shows Weekly, and Monthly at the month's last review (D-173).
 */
import type { Card } from '../model/card';
import { kindOf, type Category } from '../model/category';
import { createCompletion, type CompletionRecord } from '../model/completion';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { TabId } from '../model/tab';
import { addDays, endOfMonth, parts, seasonOf, weekdayOf } from '../tabs/dates';
import { MONTH_TAB_IDS } from '../tabs/daysSeasons';
import { tabLayout, type TabSettings } from '../tabs/engine';
import type { Settings } from '../model/settings';
import { placeCard } from './placement';

export interface ReviewSection {
  tabId: TabId;
  cards: Card[];
  /** Undated cards left in this section get a skip. */
  skipIfKept: boolean;
}

export function isReviewDay(date: LocalDate, settings: Pick<Settings, 'reviewDay'>): boolean {
  return weekdayOf(date) === settings.reviewDay;
}

/** The current review: today on the review day, else the latest review day before it. */
export function currentReviewDate(
  today: LocalDate,
  settings: Pick<Settings, 'reviewDay'>,
): LocalDate {
  return addDays(today, -((weekdayOf(today) - settings.reviewDay + 7) % 7));
}

/** The first day of a month in (review day, review day + 7], if any. */
function monthStartInComingWeek(reviewDate: LocalDate): LocalDate | null {
  for (let i = 1; i <= 7; i += 1) {
    const date = addDays(reviewDate, i);
    if (parts(date).day === 1) return date;
  }
  return null;
}

/**
 * The sections of the review on `reviewDate`. A review opened later in the week (D-167)
 * keeps that day's sections and skip rules, but places cards where they are on `placedOn`,
 * so they match the card box the user sees.
 */
export function reviewSections(
  cards: readonly Card[],
  categories: readonly Category[],
  reviewDate: LocalDate,
  settings: TabSettings,
  placedOn: LocalDate = reviewDate,
): ReviewSection[] {
  const monthStart = monthStartInComingWeek(reviewDate);
  const layout = tabLayout(placedOn, settings);
  const sections =
    settings.mode === 'classic'
      ? classicSections(reviewDate, monthStart, layout)
      : settings.mode === 'broad'
        ? broadSections(reviewDate)
        : daysSeasonsSections(reviewDate, monthStart);
  for (const card of cards) {
    const kind = kindOf(card.categoryId, categories);
    if (kind === undefined || kind === 'daily') continue;
    const tab = placeCard(card, kind, placedOn, layout);
    sections.find((s) => s.tabId === tab)?.cards.push(card);
  }
  return sections.filter((s) => s.cards.length > 0);
}

function classicSections(
  reviewDate: LocalDate,
  monthStart: LocalDate | null,
  layout: ReturnType<typeof tabLayout>,
): ReviewSection[] {
  const sections: ReviewSection[] = [];
  for (let offset = 7; offset <= 13; offset += 1) {
    sections.push({
      tabId: layout.tabFor(addDays(reviewDate, offset)),
      cards: [],
      skipIfKept: true,
    });
  }
  if (monthStart !== null) {
    const tabId = MONTH_TAB_IDS[parts(monthStart).month - 1] as TabId;
    sections.push({ tabId, cards: [], skipIfKept: false });
  }
  return sections;
}

/**
 * Daily / Weekly / Monthly (D-173): Weekly every review, Monthly at the month's last
 * review, to pick what to pull to Today in the coming days. Nothing left there gets a skip.
 */
function broadSections(reviewDate: LocalDate): ReviewSection[] {
  const sections: ReviewSection[] = [{ tabId: 'weekly', cards: [], skipIfKept: false }];
  if (addDays(reviewDate, 7) > endOfMonth(reviewDate)) {
    sections.push({ tabId: 'monthly', cards: [], skipIfKept: false });
  }
  return sections;
}

function daysSeasonsSections(reviewDate: LocalDate, monthStart: LocalDate | null): ReviewSection[] {
  const isLastReviewOfMonth = addDays(reviewDate, 7) > endOfMonth(reviewDate);
  const sections: ReviewSection[] = [
    { tabId: 'nextWeek', cards: [], skipIfKept: true },
    { tabId: 'thisMonth', cards: [], skipIfKept: isLastReviewOfMonth },
  ];
  if (monthStart !== null) {
    sections.push(
      { tabId: 'nextMonth', cards: [], skipIfKept: false },
      { tabId: seasonOf(parts(monthStart).month), cards: [], skipIfKept: false },
    );
  }
  return sections;
}

export interface PendingReview {
  /** The review day this review belongs to. */
  reviewDate: LocalDate;
  sections: ReviewSection[];
  cardCount: number;
}

/**
 * The review on offer today, or null (part 9.1, D-167): the current review, from its review
 * day until the next one, unless it is done or has no cards. Older missed reviews are never
 * offered (D-063).
 */
export function pendingReview(input: {
  cards: readonly Card[];
  categories: readonly Category[];
  today: LocalDate;
  settings: TabSettings & Pick<Settings, 'reviewDay'>;
  /** The review day of the last review finished. */
  reviewDoneOn: LocalDate | null;
}): PendingReview | null {
  const reviewDate = currentReviewDate(input.today, input.settings);
  if (input.reviewDoneOn !== null && input.reviewDoneOn >= reviewDate) return null;
  const sections = reviewSections(
    input.cards,
    input.categories,
    reviewDate,
    input.settings,
    input.today,
  );
  const cardCount = sections.reduce((n, s) => n + s.cards.length, 0);
  return cardCount === 0 ? null : { reviewDate, sections, cardCount };
}

/**
 * A card left where it is gets a skip when the review is finished: undated, in a skipping
 * section, and filed by the review day (D-062, D-167). Dated cards move on by date.
 */
export function skipsIfKept(
  card: Card,
  section: Pick<ReviewSection, 'skipIfKept'>,
  reviewDate: LocalDate,
): boolean {
  const filedLater = card.filedOn !== null && card.filedOn > reviewDate;
  return section.skipIfKept && card.dueDate === null && !filedLater;
}

export interface ReviewOutcome {
  cards: Card[];
  records: CompletionRecord[];
}

/**
 * Applies a finished review: every card the user left where it was is marked as kept on
 * this review (for the season rule), and undated cards in skipping sections get a skip,
 * unless they were filed after the review day (D-167).
 */
export function finishReview(
  sections: readonly ReviewSection[],
  movedCardIds: ReadonlySet<string>,
  reviewDate: LocalDate,
  ctx: ModelContext,
): ReviewOutcome {
  const cards: Card[] = [];
  const records: CompletionRecord[] = [];
  const seen = new Set<string>();
  for (const section of sections) {
    for (const card of section.cards) {
      if (movedCardIds.has(card.id) || seen.has(card.id)) continue;
      seen.add(card.id);
      cards.push({ ...card, reviewKeptOn: reviewDate, updatedAt: timestamp(ctx.clock) });
      if (skipsIfKept(card, section, reviewDate)) {
        records.push(
          createCompletion({ cardId: card.id, date: reviewDate, outcome: 'skipped' }, ctx),
        );
      }
    }
  }
  return { cards, records };
}
