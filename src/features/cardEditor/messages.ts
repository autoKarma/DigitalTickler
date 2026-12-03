import type { FinishProblemCode } from '@domain/model';

/** What still stops a card from being filed, in the user's words. */
export const FILE_PROBLEM_TEXT: Record<FinishProblemCode, string> = {
  titleRequired: 'Give the card a title first.',
  tabOrDateRequired: 'Choose a date or a tab to file it in.',
  recurrenceRequired: 'Choose how often it repeats.',
  invalidRecurrence: 'Check how often it repeats.',
};
