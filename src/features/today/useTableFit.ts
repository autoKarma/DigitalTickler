import { useLayoutEffect, useState, type RefObject } from 'react';
import { card } from '@ui/tokens/tokens';
import { fitCards, type Fit } from '@ui/CardSlotGrid/fit';

/** Room kept free under the table for the pile of completed cards. */
const PILE_ROOM = 96;
/** The grid gap when nothing is rendered yet to measure. */
const FALLBACK_GAP = 12;

/**
 * Sizes the Today table so `count` cards fit between the element's top and the bottom of
 * the screen (WL 8.1, D-081); the rest scroll. Re-measures when the window or the element
 * changes size.
 */
export function useTableFit(ref: RefObject<HTMLElement | null>, count: number): Fit | undefined {
  const [fit, setFit] = useState<Fit>();
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      const top = rect.top + window.scrollY;
      const viewport = window.visualViewport?.height ?? window.innerHeight;
      const grid = element.querySelector('ul');
      const gap = grid ? parseFloat(getComputedStyle(grid).columnGap) : NaN;
      const next = fitCards({
        width: rect.width,
        height: viewport - top - PILE_ROOM,
        count,
        gap: Number.isFinite(gap) ? gap : FALLBACK_GAP,
        aspect: card.aspectRatio,
      });
      setFit((prev) =>
        prev?.columns === next.columns && Math.abs(prev.cardWidth - next.cardWidth) < 0.5
          ? prev
          : next,
      );
    };
    measure();
    window.addEventListener('resize', measure);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [ref, count]);
  return fit;
}
