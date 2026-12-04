/** Sizes of a routine card's parts (part 5.2a, D-108), shared by the card and the table. */
import type { RoutineTextSize } from '@domain/model';

/** Height of one item line per text size, px (D-108). Also used to size the card. */
export const ROUTINE_LINE_HEIGHT: Record<RoutineTextSize, number> = {
  small: 26,
  medium: 32,
  large: 40,
};

/** Height of the title band, px. */
export const ROUTINE_HEAD_HEIGHT = 34;
