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
  /** Cards behind this divider, front to back. Only their colors are drawn. */
  cards: readonly { categoryId: string; color?: string | null; tabId?: string | null }[];
}

/**
 * The box's proportions, in SVG user units (100 wide). `BOX` is the usual miniature; `tallBox`
 * stretches it front to back so every tab is big enough to tap (part 6.4).
 */
export interface BoxGeometry {
  width: number;
  height: number;
  /** Outer left/right edges of the box front. */
  x0: number;
  x1: number;
  wall: number;
  /** Screen rise per unit of depth. */
  rise: number;
  /** Inward shift per unit of depth on each side (a hint of perspective). */
  taper: number;
  /** Interior depth in depth units. */
  depth: number;
  /** Screen y of the front rim. */
  frontRim: number;
  /** How far dividers and cards stand above the rim. */
  dividerUp: number;
  cardUp: number;
  tabHeight: number;
  /** Finger notch in the front panel. */
  notchRadius: number;
  /** Thickness (depth units) of one divider / one card before any squeezing. */
  dividerThickness: number;
  cardThickness: number;
  frontGap: number;
  backGap: number;
  /** Most cards drawn per section; more cards still take up their full depth. */
  maxCardsPerSection: number;
  /** Font size of the tab names. */
  labelSize: number;
}

export const BOX: BoxGeometry = {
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
  /**
   * How far dividers and cards stand above the rim, and the tab height. Cards stand as tall
   * as the dividers, so their edges peek up between them, and tabs are short enough that a
   * sliver of each divider shows below its tab, like a real box (D-130).
   */
  dividerUp: 8,
  cardUp: 8,
  tabHeight: 3.2,
  /** Finger notch in the front panel. */
  notchRadius: 7,
  /** Thickness (depth units) of one divider / one card before any squeezing. */
  dividerThickness: 2.4,
  cardThickness: 1,
  frontGap: 1.5,
  backGap: 2,
  /** Most cards drawn per section; more cards still take up their full depth. */
  maxCardsPerSection: 10,
  labelSize: 3.2 * 0.75,
};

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
  /** The short name (e.g. "Smdy"), for small tabs. */
  label: string;
  /** The full name (e.g. "Someday"), drawn when it fits on the tab. */
  fullLabel: string;
  tab: { x: number; y: number; width: number; height: number };
}

export interface CardShape extends ShapeBase {
  kind: 'card';
  sectionId: string;
  categoryId: string;
  /** The card's own color (D-141); none: its type's. */
  color: string | null;
  /** The tab the card was filed behind: Weekly and Monthly cards have their colors (D-174). */
  tabId: string | null;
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

/** Tab cut positions: left, center and right (part 6.4, chosen by the user). */
export const TAB_POSITIONS = 3;

/** How much darker (lightness points) the back divider is than the front one (D-130). */
export const DEPTH_SHADE = 8;

/** Lightness points to take off a divider standing at depth z: none at the front (D-130). */
export function depthShade(z: number, box: BoxGeometry = BOX): number {
  const share = (z - box.frontGap) / (box.depth - box.frontGap);
  return DEPTH_SHADE * Math.min(1, Math.max(0, share));
}

/** Share of the depth the dividers may take before only the cards are squeezed. */
const DIVIDER_SHARE = 0.6;

/** Screen y of the rim at depth z. */
export function rimY(z: number, box: BoxGeometry = BOX): number {
  return box.frontRim - z * box.rise;
}

/** Left/right edges of an item standing at depth z. */
export function itemSpan(z: number, box: BoxGeometry = BOX): { left: number; right: number } {
  const inset = box.wall + 1.5 + z * box.taper;
  return { left: box.x0 + inset, right: box.x1 - inset };
}

/**
 * How much the dividers and the cards are squeezed to fit the box. While the dividers take
 * no more than their share of the depth, they keep their thickness and only the cards are
 * squeezed, so the tabs stay evenly spaced (the tall box relies on that, part 6.4).
 */
function squeeze(sections: number, cards: number, box: BoxGeometry) {
  const dividers = sections * box.dividerThickness;
  const raw = dividers + cards * box.cardThickness;
  const available = box.depth - box.frontGap - box.backGap;
  if (raw <= available) return { divider: 1, card: 1, available };
  if (dividers <= available * DIVIDER_SHARE) {
    return { divider: 1, card: (available - dividers) / (cards * box.cardThickness), available };
  }
  const scale = available / raw;
  return { divider: scale, card: scale, available };
}

export function layoutCardBox(
  sections: readonly CardBoxSection[],
  tabPositions = TAB_POSITIONS,
  box: BoxGeometry = BOX,
): BoxLayout {
  const positions = Math.max(1, Math.floor(tabPositions));
  const totalCards = sections.reduce((sum, s) => sum + s.cards.length, 0);
  const scale = squeeze(sections.length, totalCards, box);
  const bottom = box.frontRim + box.notchRadius + 1;

  const frontToBack: BoxShape[] = [];
  let z = box.frontGap;
  sections.forEach((section, index) => {
    const { left, right } = itemSpan(z, box);
    const width = right - left;
    const top = rimY(z, box) - box.dividerUp;
    const tabWidth = width / positions;
    const slot = index % positions;
    const tabX = positions === 1 ? left : left + (slot * (width - tabWidth)) / (positions - 1);
    frontToBack.push({
      kind: 'divider',
      sectionId: section.id,
      colorId: section.colorId,
      label: section.abbr ?? section.label,
      fullLabel: section.label,
      z,
      x: left,
      y: top,
      width,
      height: bottom - top,
      tab: { x: tabX, y: top - box.tabHeight, width: tabWidth, height: box.tabHeight + 1 },
    });
    z += box.dividerThickness * scale.divider;

    const span = section.cards.length * box.cardThickness * scale.card;
    const drawn = sampleCards(section.cards, box.maxCardsPerSection);
    drawn.forEach((card, i) => {
      const cz = z + (span * i) / drawn.length;
      const edges = itemSpan(cz, box);
      const cardTop = rimY(cz, box) - box.cardUp;
      frontToBack.push({
        kind: 'card',
        sectionId: section.id,
        categoryId: card.categoryId,
        color: card.color ?? null,
        tabId: card.tabId ?? null,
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
    squeezed: scale.card < 1,
    fill: Math.min(1, (z - box.frontGap) / scale.available),
    totalCards,
  };
}

/** The tab name that fits: the full name when it does, else the short one. */
export function tabText(divider: DividerShape, box: BoxGeometry = BOX): string {
  // Leaves a little room at each end of the tab.
  const maxChars = Math.max(1, Math.floor((divider.tab.width - 2) / (box.labelSize * 0.56)));
  if (divider.fullLabel.length <= maxChars) return divider.fullLabel;
  return divider.label.slice(0, maxChars);
}

/** The SVG viewBox for a box: a little room above the back tabs. */
export function viewBoxOf(box: BoxGeometry = BOX) {
  const top = -box.tabHeight - 4;
  return { x: 0, y: top, width: box.width, height: box.height - top };
}

/**
 * The box stretched front to back (part 6.4), so that drawn `widthPx` wide, every tab can be
 * tapped. A tab is drawn `tabPx` tall (D-130), and its tap area runs on down over the sliver
 * of its divider below, to the top of the divider in front: dividers are spaced so that the
 * two together are at least `minTabPx`. Tabs in the same position are `positions` dividers
 * apart, so a tab never hides part of another. The box is as deep as its dividers and cards
 * need, the cards taking at most 40% of it (more are squeezed), so the dividers keep their
 * spacing however full it is.
 */
/**
 * A card's thickness in the tall box: a thin line behind its tab, a quarter of the usual,
 * so a tab with many cards doesn't take up a large share of the box (quick fix, D-178).
 */
export const TALL_CARD_THICKNESS = BOX.cardThickness / 4;

export function tallBox(
  sectionCount: number,
  widthPx: number,
  { minTabPx = 44, tabPx = 28, positions = TAB_POSITIONS, cardCount = 0 } = {},
): BoxGeometry {
  const unitPx = widthPx / BOX.width;
  const tabHeight = Math.max(BOX.tabHeight, Math.min(tabPx, minTabPx) / unitPx);
  const spacing = Math.max((minTabPx / unitPx - tabHeight) * 1.02, (tabHeight / positions) * 1.05);
  const rise = Math.max(BOX.rise, spacing / BOX.dividerThickness);
  const dividers = sectionCount * BOX.dividerThickness;
  const cards = Math.min(
    cardCount * TALL_CARD_THICKNESS,
    (dividers * (1 - DIVIDER_SHARE)) / DIVIDER_SHARE,
  );
  const depth = Math.max(16, Math.ceil(dividers + cards + BOX.frontGap + BOX.backGap));
  const frontRim = depth * rise + BOX.dividerUp;
  return {
    ...BOX,
    // Less perspective, so a tab never reaches over the one beside it further back.
    taper: Math.min(BOX.taper, 0.02),
    rise,
    depth,
    tabHeight,
    frontRim,
    cardThickness: TALL_CARD_THICKNESS,
    height: frontRim + (BOX.height - BOX.frontRim),
    // About 15px, whatever the size of the box.
    labelSize: Math.min(tabHeight * 0.62, 15 / unitPx),
  };
}

/** Where a tab is, in percent of the drawing (for a button laid over it). */
export interface TabTarget {
  sectionId: string;
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * The tabs of a laid-out box as boxes in percent of its viewBox, front of the box first. Each
 * covers its tab and the sliver of its divider below, down to the top of the divider in front
 * (the front divider: down to the box's rim), so it is bigger than the tab drawn (D-130).
 */
export function tabTargets(layout: BoxLayout, box: BoxGeometry = BOX): TabTarget[] {
  const view = viewBoxOf(box);
  const dividers = layout.shapes.filter((s): s is DividerShape => s.kind === 'divider').reverse();
  return dividers.map((d, index) => {
    const front = dividers[index - 1];
    const bottom = front === undefined ? box.frontRim : front.y;
    return {
      sectionId: d.sectionId,
      left: (d.tab.x / view.width) * 100,
      top: ((d.tab.y - view.y) / view.height) * 100,
      width: (d.tab.width / view.width) * 100,
      height: ((bottom - d.tab.y) / view.height) * 100,
    };
  });
}
