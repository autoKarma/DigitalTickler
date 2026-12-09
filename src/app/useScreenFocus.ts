import { useEffect, useRef } from 'react';

/** How long to wait for a screen that loads on demand to show its heading. */
const WAIT_MS = 2000;

/**
 * When the screen changes (11.3, D-181), focus moves to its main heading, so a screen
 * reader says where you are and Tab starts from the top of the new screen. Not on the
 * first screen, and not when the new screen put focus somewhere itself (the new card's
 * title, a dialog).
 */
/**
 * Shown on screen. While the next screen loads, the old one is hidden (display: none) but
 * can still hold focus for a moment, so a hidden element doesn't count. Where the browser
 * can't tell (no `checkVisibility`), everything counts as shown.
 */
function shown(element: Element): boolean {
  return typeof element.checkVisibility !== 'function' || element.checkVisibility();
}

export function useScreenFocus(screenKey: string): void {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return undefined;
    }
    const until = performance.now() + WAIT_MS;
    let frame = requestAnimationFrame(function look() {
      const at = document.activeElement;
      // Something on the new screen already has focus (not a leftover link from the old one).
      if (at !== null && at !== document.body && !at.closest('nav, header') && shown(at)) return;
      const heading = [...document.querySelectorAll<HTMLElement>('main h1')].find(shown);
      if (heading) {
        if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      } else if (performance.now() < until) {
        frame = requestAnimationFrame(look);
      }
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [screenKey]);
}
