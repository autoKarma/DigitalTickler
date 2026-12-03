/**
 * Geometry for the miniature card box, seen from the front and about 45° above (D-041).
 * Pure functions: sections in, shapes out (SVG user units, 100 wide).
 *
 * Depth runs from the front of the box (z = 0) to the back. Each section is a tab divider
 * followed by the cards filed behind it, so a section's depth shows roughly how many cards
 * it holds. Shapes are returned back-to-front, i.e. in painting order.
 */
import { sampleCards } from './sampleCards';

export interface CardBoxSection {
  id: string;
  /** Full tab name, e.g. "Monday". */
  label: string;
  /** Short name drawn on the tab when labels are shown, e.g. "Mon". */
  abbr?: string | undefined;
  /** Divider color: a tab color id (day, future, archive), or a category id to borrow its color. */
  colorId: string;
  /** Cards behind this divider, front to back. Only their categories are drawn. */
  cards: readonly { categoryId: string }[];
}

export const BOX = {
  width: 100,
  height: 80,
  /** Outer left/right edges of the box front. */
  x0: 3,
  x1: 97,
  wall: 2.5,
  /** Screen rise per unit of depth (a 45° view, exaggerated a little so cards show). */
  rise: 0.75,
  /** Inward shift per unit of depth on each side (a hint of perspective). */
  taper: 0.05,
  /** Interior depth in depth units. */
  depth: 64,
  /** Screen y of the front rim. */
  frontRim: 63,
  /** How far dividers and cards stand above the rim, and the tab height. */
  dividerUp: 8,
  cardUp: 6,
  tabHeight: 5.5,
  /** Finger notch in the front panel. */
  notchRadius: 7,
  /** Thickness (depth units) of one divider / one card before any squeezing. */
  dividerThickness: 2.4,
  cardThickness: 1,
  frontGap: 1.5,
  backGap: 2,
  /** Most cards drawn per section; more cards still take up their full depth. */
  maxCardsPerSection: 10,
} as const;

interface ShapeBase {
  /** Depth of the item's face (0 = front). */
  z: number;
  x: number;
  y: number;
  width: number;
  /** Down to just below the notch; the front panel hides the rest. */
  height: number;
}

export interface DividerShape extends ShapeBase {
  kind: 'divider';
  sectionId: string;
  colorId: string;
  label: string;
  tab: { x: number; y: number; width: number; height: number };
}

export interface CardShape extends ShapeBase {
  kind: 'card';
  sectionId: string;
  categoryId: string;
}

export type BoxShape = DividerShape | CardShape;

export interface BoxLayout {
  /** Back-to-front, ready to paint. */
  shapes: BoxShape[];
  /** True when the cards had to be squeezed to fit the box. */
  squeezed: boolean;
  /** Depth used, 0–1. */
  fill: number;
  totalCards: number;
}

/** Screen y of the rim at depth z. */
export function rimY(z: number): number {
  return BOX.frontRim - z * BOX.rise;
}

/** Left/right edges of an item standing at depth z. */
export function itemSpan(z: number): { left: number; right: number } {
  const inset = BOX.wall + 1.5 + z * BOX.taper;
  return { left: BOX.x0 + inset, right: BOX.x1 - inset };
}

export function layoutCardBox(sections: readonly CardBoxSection[], tabPositions = 5): BoxLayout {
  const positions = Math.max(1, Math.floor(tabPositions));
  const totalCards = sections.reduce((sum, s) => sum + s.cards.length, 0);
  const raw = sections.length * BOX.dividerThickness + totalCards * BOX.cardThickness;
  const available = BOX.depth - BOX.frontGap - BOX.backGap;
  const scale = raw > available ? available / raw : 1;
  const bottom = BOX.frontRim + BOX.notchRadius + 1;

  const frontToBack: BoxShape[] = [];
  let z = BOX.frontGap;
  sections.forEach((section, index) => {
    const { left, right } = itemSpan(z);
    const width = right - left;
    const top = rimY(z) - BOX.dividerUp;
    const tabWidth = width / positions;
    const slot = index % positions;
    const tabX = positions === 1 ? left : left + (slot * (width - tabWidth)) / (positions - 1);
    frontToBack.push({
      kind: 'divider',
      sectionId: section.id,
      colorId: section.colorId,
      label: section.abbr ?? section.label,
      z,
      x: left,
      y: top,
      width,
      height: bottom - top,
      tab: { x: tabX, y: top - BOX.tabHeight, width: tabWidth, height: BOX.tabHeight + 1 },
    });
    z += BOX.dividerThickness * scale;

    const span = section.cards.length * BOX.cardThickness * scale;
    const drawn = sampleCards(section.cards, BOX.maxCardsPerSection);
    drawn.forEach((card, i) => {
      const cz = z + (span * i) / drawn.length;
      const edges = itemSpan(cz);
      const cardTop = rimY(cz) - BOX.cardUp;
      frontToBack.push({
        kind: 'card',
        sectionId: section.id,
        categoryId: card.categoryId,
        z: cz,
        x: edges.left,
        y: cardTop,
        width: edges.right - edges.left,
        height: bottom - cardTop,
      });
    });
    z += span;
  });

  return {
    shapes: frontToBack.reverse(),
    squeezed: scale < 1,
    fill: Math.min(1, (z - BOX.frontGap) / available),
    totalCards,
  };
}
