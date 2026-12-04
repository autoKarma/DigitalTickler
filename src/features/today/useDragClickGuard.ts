import { useCallback, useRef } from 'react';

/** A touch released after a drag can still produce a click; ignore clicks this soon after. */
export const CLICK_AFTER_DRAG_MS = 400;

/**
 * Remembers for a moment that a drag just ended, so letting go of a card never also taps
 * one of its halves (D-083).
 */
export function useDragClickGuard() {
  const justDragged = useRef(false);
  const dragEnded = useCallback(() => {
    justDragged.current = true;
    window.setTimeout(() => {
      justDragged.current = false;
    }, CLICK_AFTER_DRAG_MS);
  }, []);
  return { justDragged, dragEnded };
}
