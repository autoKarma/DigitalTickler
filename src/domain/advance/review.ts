/**
 * The weekly review's selection and outcome rules (WL 8.9; D-062, D-063). The screen
 * itself is Phase 9.
 *
 * Shown every review: Next week and This month. When a month starts within the coming
 * week (after the review day, up to 7 days on): Next month and that month's season too.
 * Left where they are: undated Next week cards get a skip; undated This month cards get a
 * skip at the month's last review. One review gives a card at most one skip, and missed
 * reviews give none.
 */
import type { Card } from '../model/card';
import { kindOf, type Category } from '../model/category';
import { createCompletion, type CompletionRecord } from '../model/completion';
import { timestamp, type ModelContext } from '../model/ids';
import type { LocalDate } from '../model/localDate';
import type { TabId } from '../model/tab';
import { addDays, endOfMonth, parts, seasonOf, weekdayOf } from '../tabs/dates';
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

/** The first day of a month in (review day, review day + 7], if any. */
function monthStartInComingWeek(reviewDate: LocalDate): LocalDate | null {
  for (let i = 1; i <= 7; i += 1) {
    const date = addDays(reviewDate, i);
    if (parts(date).day === 1) return date;
  }
  return null;
}

export function reviewSections(
  cards: readonly Card[],
  categories: readonly Category[],
  reviewDate: LocalDate,
  settings: TabSettings,
): ReviewSection[] {
  const monthStart = monthStartInComingWeek(reviewDate);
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

  const layout = tabLayout(reviewDate, settings);
  for (const card of cards) {
    const kind = kindOf(card.categoryId, categories);
    if (kind === undefined || kind === 'daily') continue;
    const tab = placeCard(card, kind, reviewDate, layout);
    sections.find((s) => s.tabId === tab)?.cards.push(card);
  }
  return sections.filter((s) => s.cards.length > 0);
}

export interface ReviewOutcome {
  cards: Card[];
  records: CompletionRecord[];
}

/**
 * Applies a finished review: every card the user left where it was is marked as kept on
 * this review (for the season rule), and undated cards in skipping sections get a skip.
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
      if (section.skipIfKept && card.dueDate === null) {
        records.push(
          createCompletion({ cardId: card.id, date: reviewDate, outcome: 'skipped' }, ctx),
        );
      }
    }
  }
  return { cards, records };
}
