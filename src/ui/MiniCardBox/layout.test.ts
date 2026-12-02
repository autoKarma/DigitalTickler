import { describe, expect, it } from 'vitest';
import { BOX, itemSpan, layoutCardBox, rimY, type CardBoxSection } from './layout';

const section = (
  id: string,
  count: number,
  colorId = 'day',
  categoryId = 'daily',
): CardBoxSection => ({
  id,
  label: id,
  colorId,
  cards: Array.from({ length: count }, () => ({ categoryId })),
});

describe('layoutCardBox', () => {
  it('draws nothing for an empty box', () => {
    expect(layoutCardBox([])).toEqual({ shapes: [], squeezed: false, fill: 0, totalCards: 0 });
  });

  it('puts the first section at the front and paints back to front', () => {
    const { shapes } = layoutCardBox([
      section('sun', 1),
      section('mon', 1),
      section('arc', 0, 'archive'),
    ]);
    const dividers = shapes.filter((s) => s.kind === 'divider');
    expect(dividers.map((d) => d.sectionId)).toEqual(['arc', 'mon', 'sun']);
    const depths = shapes.map((s) => s.z);
    expect(depths).toEqual([...depths].sort((a, b) => b - a));
  });

  it('places each section’s cards right behind its divider', () => {
    const { shapes } = layoutCardBox([section('sun', 2), section('mon', 1)]);
    const frontToBack = [...shapes].reverse().map((s) => `${s.kind}:${s.sectionId}`);
    expect(frontToBack).toEqual(['divider:sun', 'card:sun', 'card:sun', 'divider:mon', 'card:mon']);
  });

  it('gives fuller sections more depth', () => {
    const { shapes } = layoutCardBox([section('a', 2), section('b', 12), section('c', 0)]);
    const z = (id: string) =>
      shapes.find((s) => s.kind === 'divider' && s.sectionId === id)?.z ?? NaN;
    expect(z('c') - z('b')).toBeGreaterThan(z('b') - z('a'));
  });

  it('dividers stand taller than cards, and items further back sit higher', () => {
    const { shapes } = layoutCardBox([section('a', 1), section('b', 0)]);
    const [back, card, front] = shapes;
    expect(card?.kind).toBe('card');
    expect(front?.kind).toBe('divider');
    expect(rimY(front?.z ?? 0) - (front?.y ?? 0)).toBe(BOX.dividerUp);
    expect(rimY(card?.z ?? 0) - (card?.y ?? 0)).toBe(BOX.cardUp);
    expect(back?.y).toBeLessThan(front?.y ?? 0);
  });

  it('staggers tabs left to right from the front, wrapping after the last position', () => {
    const { shapes } = layoutCardBox(
      Array.from({ length: 7 }, (_, i) => section(`s${String(i)}`, 0)),
      3,
    );
    const tabs = shapes
      .filter((s) => s.kind === 'divider')
      .reverse()
      .map((d) => {
        const { left } = itemSpan(d.z);
        return Math.round(((d.tab.x - left) / (d.width - d.tab.width)) * 2);
      });
    expect(tabs).toEqual([0, 1, 2, 0, 1, 2, 0]);
  });

  it('squeezes an overfull box to fit, still counting every card', () => {
    const big = layoutCardBox([section('a', 200), section('b', 100)]);
    expect(big.squeezed).toBe(true);
    expect(big.fill).toBeCloseTo(1, 5);
    expect(big.totalCards).toBe(300);
    const deepest = Math.max(...big.shapes.map((s) => s.z));
    expect(deepest).toBeLessThanOrEqual(BOX.depth - BOX.backGap);
    // Drawing is capped per section.
    expect(big.shapes.filter((s) => s.kind === 'card')).toHaveLength(2 * BOX.maxCardsPerSection);
  });

  it('reports a partly filled box', () => {
    const half = layoutCardBox([section('a', 5)]);
    expect(half.squeezed).toBe(false);
    expect(half.fill).toBeGreaterThan(0);
    expect(half.fill).toBeLessThan(0.25);
  });

  it('uses the short label on the tab when given, and a single tab position when asked', () => {
    const { shapes } = layoutCardBox([{ ...section('mon', 0), label: 'Monday', abbr: 'Mon' }], 1);
    const divider = shapes[0];
    expect(divider?.kind === 'divider' && divider.label).toBe('Mon');
    expect(divider?.kind === 'divider' && divider.tab.x).toBe(divider?.x);
  });

  it('narrows items slightly with depth', () => {
    expect(itemSpan(40).left).toBeGreaterThan(itemSpan(0).left);
    expect(itemSpan(40).right).toBeLessThan(itemSpan(0).right);
  });
});
