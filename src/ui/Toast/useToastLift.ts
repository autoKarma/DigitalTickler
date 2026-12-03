import { useLayoutEffect, type RefObject } from 'react';

/** Set while a bottom bar is on screen: how far from the bottom toasts should sit. */
export const TOAST_BOTTOM_VAR = '--toast-bottom';

/** A bar whose top is within this many px of the bottom of the screen counts as a bottom bar. */
const NEAR_BOTTOM = 160;

/**
 * Keeps toasts clear of a bar stuck to the bottom of the screen (the card editor's File
 * bar, D-082): while the bar is near the bottom, toasts sit `gap` px above its top edge.
 * Re-measures on scroll, resize and an on-screen keyboard. When the bar is higher up the
 * page, toasts stay in their usual place below it.
 */
export function useToastLift(ref: RefObject<HTMLElement | null>, gap = 8): void {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const root = document.documentElement;
    const update = () => {
      const viewport = window.visualViewport?.height ?? window.innerHeight;
      const fromBottom = viewport - element.getBoundingClientRect().top;
      if (fromBottom > 0 && fromBottom <= NEAR_BOTTOM) {
        root.style.setProperty(TOAST_BOTTOM_VAR, `${String(Math.ceil(fromBottom + gap))}px`);
      } else {
        root.style.removeProperty(TOAST_BOTTOM_VAR);
      }
    };
    update();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.visualViewport?.removeEventListener('resize', update);
      root.style.removeProperty(TOAST_BOTTOM_VAR);
    };
  }, [ref, gap]);
}
