/** Swiping a toast away (13.2, D-196). */

/** Sideways movement (px) before a press becomes a swipe; less is a tap. */
export const SWIPE_START = 8;
/** A swipe this far (px), or this share of the toast's width if more, closes it. */
const SWIPE_DISTANCE = 60;
const SWIPE_SHARE = 0.3;
/** A flick this fast (px/s) the same way, past a short distance, closes it too. */
const FLICK_SPEED = 500;
const FLICK_DISTANCE = 20;

/**
 * Whether a sideways swipe that let go at `offset` px, moving at `velocity` px/s, closes a
 * toast `width` px wide (13.2): far enough, or a quick flick the same way.
 */
export function swipeDismisses(offset: number, velocity: number, width: number): boolean {
  if (Math.abs(offset) >= Math.max(SWIPE_DISTANCE, width * SWIPE_SHARE)) return true;
  return (
    Math.abs(velocity) >= FLICK_SPEED &&
    Math.abs(offset) >= FLICK_DISTANCE &&
    Math.sign(velocity) === Math.sign(offset)
  );
}
