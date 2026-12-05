/** Sizes of a routine card's parts (part 5.2a, D-108), shared by the card and the table. */
import type { RoutineTextSize } from '@domain/model';

type OwnSize = Exclude<RoutineTextSize, 'asCards'>;

/** Height of one item line per text size, px (D-108). Also used to size the card. */
const LINE_HEIGHT: Record<OwnSize, number> = { small: 26, medium: 32, large: 40 };
/** Item text size per text size, rem (D-108). */
const FONT_SIZE: Record<OwnSize, number> = { small: 0.8125, medium: 0.9375, large: 1.1875 };

export interface RoutineText {
  /** Height of one item line, px. */
  line: number;
  /** Item text size, rem. */
  font: number;
}

/**
 * A routine card's item line height and text size: its own size, or (`asCards`, D-148)
 * medium scaled by the card text size from Settings.
 */
export function routineText(size: RoutineTextSize, fontScale: number): RoutineText {
  if (size !== 'asCards') return { line: LINE_HEIGHT[size], font: FONT_SIZE[size] };
  const scale = Number.isFinite(fontScale) && fontScale > 0 ? fontScale : 1;
  return {
    line: Math.round(LINE_HEIGHT.medium * scale),
    font: Math.round(FONT_SIZE.medium * scale * 10000) / 10000,
  };
}

/** Height of the title band, px. */
export const ROUTINE_HEAD_HEIGHT = 34;

/** Height of one subtask line on a project card (6.2b), px: a routine's small line. */
export const PROJECT_LINE_HEIGHT = 26;

/**
 * Room a project card's title band takes above its subtasks, px, for a slot this tall: the
 * card's top third, plus a little more for the category and a title that runs long.
 */
export const projectChrome = (slotHeight: number) => slotHeight / 3 + 28;
