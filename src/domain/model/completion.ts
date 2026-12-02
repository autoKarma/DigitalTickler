/** What happened to a card on a given day (WL 7.5, 8.4, 8.8). */
import { timestamp, type ModelContext, type Timestamp } from './ids';
import { isLocalDate, type LocalDate } from './localDate';
import { isFilled, problem, type Problem } from './problem';

export const COMPLETION_OUTCOMES = ['completed', 'skipped', 'blank'] as const;
/**
 * - `completed` / `skipped`: the user tapped the card.
 * - `blank`: the day lapsed beyond the 1-week back-fill window; shown as an empty square,
 *   not counted as a miss (WL 8.8).
 */
export type CompletionOutcome = (typeof COMPLETION_OUTCOMES)[number];

export interface CompletionRecord {
  id: string;
  cardId: string;
  date: LocalDate;
  outcome: CompletionOutcome;
  /** Set when the card was checked off as part of a routine. */
  routineId: string | null;
  recordedAt: Timestamp;
}

export function createCompletion(
  input: { cardId: string; date: LocalDate; outcome: CompletionOutcome; routineId?: string | null },
  ctx: ModelContext,
): CompletionRecord {
  return {
    id: ctx.newId(),
    cardId: input.cardId,
    date: input.date,
    outcome: input.outcome,
    routineId: input.routineId ?? null,
    recordedAt: timestamp(ctx.clock),
  };
}

export type CompletionProblemCode = 'cardRequired' | 'invalidDate' | 'invalidOutcome';

export function completionProblems(record: CompletionRecord): Problem<CompletionProblemCode>[] {
  const problems: Problem<CompletionProblemCode>[] = [];
  if (!isFilled(record.cardId)) problems.push(problem('cardRequired', 'cardId'));
  if (!isLocalDate(record.date)) problems.push(problem('invalidDate', 'date'));
  if (!(COMPLETION_OUTCOMES as readonly string[]).includes(record.outcome)) {
    problems.push(problem('invalidOutcome', 'outcome'));
  }
  return problems;
}
