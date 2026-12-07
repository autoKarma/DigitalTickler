import { CATEGORY_NAME_MAX, type CategoryEditProblem } from '@domain/cards/categories';
import type { Frequency, RoutineTextSize, TabColorId } from '@domain/model';

/** Names of the routine text sizes in Settings (D-108, D-148). */
export const TEXT_SIZE_LABELS: Record<RoutineTextSize, string> = {
  asCards: 'Same as card text',
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};

/** A type's default frequency (D-153); '' = none. */
export const FREQUENCY_LABELS: Record<Frequency | '', string> = {
  '': 'None: choose on each card',
  daily: 'Every day',
  weekly: 'Every week',
  monthly: 'Every month',
  yearly: 'Every year',
};

export const NAME_PROBLEMS: Record<CategoryEditProblem, string> = {
  nameRequired: 'Give the type a name.',
  nameTooLong: `Use ${String(CATEGORY_NAME_MAX)} characters or fewer.`,
  nameTaken: 'Another type already has that name.',
  builtInName: 'Built-in types keep their names.',
  colorRequired: 'Pick a color.',
  invalidColor: 'Pick a color.',
  frequencyNotAllowed: 'Only repeating types have a default frequency.',
};

/** The tab dividers whose color can change (WL 5.1, 5.3, 5.8). */
export const TAB_COLOR_LABELS: Record<TabColorId, string> = {
  day: 'Days of the week',
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  future: 'Future dates',
  archive: 'Archive',
};

export const cardsCount = (n: number) => `${String(n)} ${n === 1 ? 'card' : 'cards'}`;
