import { describe, expect, it } from 'vitest';
import {
  BOX,
  DEPTH_SHADE,
  depthShade,
  itemSpan,
  layoutCardBox,
  rimY,
  tabTargets,
  tabText,
  tallBox,
  viewBoxOf,
  type CardBoxSection,
  type DividerShape,
} from './layout';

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

  it('uses three tab positions by default: left, center and right (part 6.4)', () => {
    const { shapes } = layoutCardBox(
      Array.from({ length: 4 }, (_, i) => section(`s${String(i)}`, 0)),
    );
    const dividers = shapes.filter((s): s is DividerShape => s.kind === 'divider').reverse();
    expect(dividers[0]?.tab.width).toBeCloseTo((dividers[0]?.width ?? 0) / 3, 5);
    expect(dividers[3]?.tab.x).toBeCloseTo(dividers[0]?.tab.x ?? NaN, 0);
  });

  it('keeps the dividers evenly spaced in a full box, squeezing only the cards', () => {
    const sections = Array.from({ length: 10 }, (_, i) => section(`s${String(i)}`, 30));
    const { shapes, squeezed } = layoutCardBox(sections);
    expect(squeezed).toBe(true);
    const z = shapes
      .filter((s) => s.kind === 'divider')
      .reverse()
      .map((d) => d.z);
    const gaps = z.slice(1).map((v, i) => v - (z[i] ?? 0));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(BOX.dividerThickness - 1e-9);
  });
});

describe('tabText', () => {
  it('draws the full name when it fits, else the short one', () => {
    const [divider] = layoutCardBox([{ ...section('someday', 0), label: 'Someday', abbr: 'Smdy' }])
      .shapes as DividerShape[];
    if (!divider) throw new Error('no divider');
    expect(tabText(divider)).toBe('Someday');
    expect(tabText({ ...divider, tab: { ...divider.tab, width: 8 } })).toBe('Smdy');
    expect(tabText({ ...divider, tab: { ...divider.tab, width: 3 } })).toBe('S');
  });
});

describe('depthShade (D-130)', () => {
  it('leaves the front divider as it is and darkens toward the back, at most DEPTH_SHADE', () => {
    expect(depthShade(BOX.frontGap)).toBe(0);
    expect(depthShade(0)).toBe(0);
    expect(depthShade((BOX.frontGap + BOX.depth) / 2)).toBeCloseTo(DEPTH_SHADE / 2, 5);
    expect(depthShade(BOX.depth)).toBe(DEPTH_SHADE);
    expect(depthShade(BOX.depth * 2)).toBe(DEPTH_SHADE);
  });
});

describe('tallBox: the card box blown up to tap a folder (part 6.4)', () => {
  const sixteen = Array.from({ length: 16 }, (_, i) => section(`s${String(i)}`, i % 4));
  const many = Array.from({ length: 28 }, (_, i) => section(`s${String(i)}`, 25));

  for (const [name, sections, widthPx] of [
    ['16 folders on a phone', sixteen, 343],
    ['28 very full folders on a narrow phone', many, 288],
    ['16 folders on a desktop', sixteen, 560],
  ] as const) {
    it(`${name}: every tab is at least 44px tall and 72px wide, and none overlap`, () => {
      const cardCount = sections.reduce((n, s) => n + s.cards.length, 0);
      const box = tallBox(sections.length, widthPx, { cardCount });
      const layout = layoutCardBox(sections, 3, box);
      const view = viewBoxOf(box);
      const heightPx = (widthPx / view.width) * view.height;
      const px = tabTargets(layout, box).map((t) => ({
        left: (t.left / 100) * widthPx,
        right: ((t.left + t.width) / 100) * widthPx,
        top: (t.top / 100) * heightPx,
        bottom: ((t.top + t.height) / 100) * heightPx,
      }));
      expect(px).toHaveLength(sections.length);
      for (const t of px) {
        expect(t.bottom - t.top).toBeGreaterThanOrEqual(44 - 1e-6);
        expect(t.right - t.left).toBeGreaterThanOrEqual(72);
        expect(t.top).toBeGreaterThanOrEqual(0);
      }
      for (let i = 0; i < px.length; i += 1) {
        for (let j = i + 1; j < px.length; j += 1) {
          const a = px[i];
          const b = px[j];
          if (!a || !b) continue;
          const apart =
            a.right <= b.left + 0.5 ||
            b.right <= a.left + 0.5 ||
            a.bottom <= b.top + 1e-6 ||
            b.bottom <= a.top + 1e-6;
          expect(apart, `tabs ${String(i)} and ${String(j)} overlap`).toBe(true);
        }
      }
    });
  }

  it('draws tabs about 28px tall, so a sliver of each divider shows below its tab (D-130)', () => {
    const widthPx = 343;
    const box = tallBox(sixteen.length, widthPx, { cardCount: 24 });
    const unitPx = widthPx / BOX.width;
    expect(box.tabHeight * unitPx).toBeCloseTo(28, 5);
    const dividers = layoutCardBox(sixteen, 3, box)
      .shapes.filter((s) => s.kind === 'divider')
      .reverse();
    for (let i = 1; i < dividers.length; i += 1) {
      const behind = dividers[i];
      const front = dividers[i - 1];
      if (!behind || !front) continue;
      // The divider in front starts at least 14px below the top of the one behind.
      expect((front.y - behind.y) * unitPx).toBeGreaterThanOrEqual(14);
    }
  });

  it('lets index cards stand as tall as the dividers, so their edges peek up between them', () => {
    const shapes = layoutCardBox([section('a', 2), section('b', 0)], 3, tallBox(2, 343)).shapes;
    const card = shapes.find((s) => s.kind === 'card');
    const front = shapes.filter((s) => s.kind === 'divider').at(-1);
    expect(card && front && card.y).toBeLessThan(front?.y ?? -Infinity);
  });

  it('keeps the usual proportions when the tabs are already big enough', () => {
    const box = tallBox(3, 2000, { positions: 5 });
    expect(box.rise).toBe(BOX.rise);
    expect(box.tabHeight).toBe(BOX.tabHeight);
  });

  it('is as deep as its dividers and cards need, the cards taking at most 40%', () => {
    const empty = tallBox(16, 343);
    const some = tallBox(16, 343, { cardCount: 10 });
    const full = tallBox(16, 343, { cardCount: 500 });
    expect(some.depth).toBeGreaterThan(empty.depth);
    expect(full.depth).toBeGreaterThan(some.depth);
    expect(tallBox(16, 343, { cardCount: 5000 }).depth).toBe(full.depth);
    // The cards fill it: little is left empty at the back.
    const layout = layoutCardBox(
      Array.from({ length: 16 }, (_, i) => section(`s${String(i)}`, i < 10 ? 1 : 0)),
      3,
      some,
    );
    expect(layout.fill).toBeGreaterThan(0.9);
  });

  it('keeps the front rim below the back of the box', () => {
    const box = tallBox(16, 343);
    expect(rimY(box.depth, box)).toBeGreaterThan(0);
    expect(box.height).toBeGreaterThan(box.frontRim);
  });

  it('shows each card as a thin line, so seven cards take less room than a divider (D-178)', () => {
    const sections = [section('a', 7), section('b', 0), section('c', 0)];
    const box = tallBox(sections.length, 343, { cardCount: 7 });
    expect(box.cardThickness).toBe(BOX.cardThickness / 4);
    const dividers = layoutCardBox(sections, 3, box)
      .shapes.filter((s): s is DividerShape => s.kind === 'divider')
      .reverse();
    const [a, b, c] = dividers.map((d) => d.z);
    const withCards = (b ?? 0) - (a ?? 0);
    const empty = (c ?? 0) - (b ?? 0);
    expect(withCards - empty).toBeCloseTo(7 * box.cardThickness, 5);
    expect(withCards - empty).toBeLessThan(box.dividerThickness);
  });
});
