/**
 * Sizing the Today table so a chosen number of cards fits on one screen (WL 8.1, D-081).
 * Tries each column count and keeps the one giving the largest cards; anything beyond the
 * chosen number scrolls.
 */
export interface FitInput {
  /** Space available for the grid, in px. */
  width: number;
  height: number;
  /** How many cards should be visible at once. */
  count: number;
  gap: number;
  /** Card width ÷ height (5 / 3 for a 3×5 card on its side). */
  aspect: number;
  /**
   * Cards never get narrower than this; default 150. Smaller cards are hard to read, and
   * the pencil's tap area would cover most of the Skip half.
   */
  minWidth?: number;
  /** …or wider than this; default 480. */
  maxWidth?: number;
}

export interface Fit {
  columns: number;
  cardWidth: number;
}

export function fitCards({
  width,
  height,
  count,
  gap,
  aspect,
  minWidth = 150,
  maxWidth = 480,
}: FitInput): Fit {
  const wanted = Math.max(1, Math.round(count));
  let best: Fit = { columns: 1, cardWidth: 0 };
  for (let columns = 1; columns <= wanted; columns += 1) {
    const rows = Math.ceil(wanted / columns);
    const byWidth = (width - (columns - 1) * gap) / columns;
    const byHeight = ((height - (rows - 1) * gap) / rows) * aspect;
    const cardWidth = Math.min(byWidth, byHeight, maxWidth);
    if (cardWidth > best.cardWidth) best = { columns, cardWidth };
  }
  if (best.cardWidth >= minWidth) return best;
  // Too small to read: use the minimum width, with as many columns as fit across.
  const across = Math.floor((width + gap) / (minWidth + gap));
  return { columns: Math.max(1, Math.min(wanted, across)), cardWidth: minWidth };
}
