import { useLayoutEffect, useMemo, useState, type RefObject } from 'react';
import { routineCapacity } from '@domain/advance';
import type { RoutineTextSize } from '@domain/model';
import { card as cardToken } from '@ui/tokens/tokens';
import {
  PROJECT_LINE_HEIGHT,
  projectChrome,
  ROUTINE_HEAD_HEIGHT,
  routineText,
} from './routineCardSize';

/** A card slot's height before anything is measured, px. */
const FALLBACK_SLOT_HEIGHT = 120;
/** The phone gap between slots (wide screens are a little roomier). */
const SLOT_GAP = 12;

/**
 * How many item lines fit on a routine card 1, 2 or 3 slots tall (WL 8.2, D-108), from the
 * width of one card slot (undefined until it's known).
 */
export function useRoutineCapacity(
  cardWidth: number | undefined,
  textSize: RoutineTextSize,
  fontScale = 1,
): readonly [number, number, number] {
  return useMemo(() => {
    const slotHeight =
      cardWidth === undefined ? FALLBACK_SLOT_HEIGHT : cardWidth / cardToken.aspectRatio;
    return routineCapacity({
      slotHeight,
      gap: SLOT_GAP,
      chrome: ROUTINE_HEAD_HEIGHT + slotHeight * cardToken.metricsShare + 4,
      lineHeight: routineText(textSize, fontScale).line,
    });
  }, [cardWidth, textSize, fontScale]);
}

/**
 * How many subtask lines fit on a project card 1, 2 or 3 slots tall (6.2b): it grows like a
 * routine card (D-119). A project card has no metrics band, so only the title band counts.
 */
export function useProjectCapacity(
  cardWidth: number | undefined,
): readonly [number, number, number] {
  return useMemo(() => {
    const slotHeight =
      cardWidth === undefined ? FALLBACK_SLOT_HEIGHT : cardWidth / cardToken.aspectRatio;
    return routineCapacity({
      slotHeight,
      gap: SLOT_GAP,
      chrome: projectChrome(slotHeight),
      lineHeight: PROJECT_LINE_HEIGHT,
    });
  }, [cardWidth]);
}

/**
 * The width of a card slot in the grids inside `ref` (catch-up has no fitted table, part
 * 5.4): measured from the first slot, again when it changes size.
 */
export function useSlotWidth(ref: RefObject<HTMLElement | null>): number | undefined {
  const [width, setWidth] = useState<number>();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const slot = element.querySelector('ul > li');
      const next = slot?.getBoundingClientRect().width;
      setWidth(next !== undefined && next > 0 ? next : undefined);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => observer?.disconnect();
  }, [ref]);
  return width;
}
