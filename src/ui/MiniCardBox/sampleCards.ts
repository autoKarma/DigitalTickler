/**
 * Picks which cards to draw so the colors stay representative when there are more cards
 * than slivers (evenly spaced samples, front to back).
 */
export function sampleCards<T>(cards: readonly T[], max: number): T[] {
  if (cards.length <= max) return [...cards];
  const step = cards.length / max;
  return Array.from({ length: max }, (_, i) => cards[Math.floor(i * step)] as T);
}
