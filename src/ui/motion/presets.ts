/**
 * Motion presets built from the motion tokens. Index-card movement is light and quick
 * (WL 3). With reduced motion, everything becomes an instant change.
 */
import type { Transition, Variants } from 'framer-motion';
import { motion, shadow, type MotionEasing } from '@ui/tokens/tokens';

export type DurationName = keyof typeof motion.duration;

export function transitionFor(
  duration: DurationName,
  easing: MotionEasing = 'standard',
  reduced = false,
): Transition {
  if (reduced) return { duration: 0 };
  return { duration: motion.duration[duration], ease: [...motion.easing[easing]] };
}

/** A gentle spring for setting a card back down. */
export function dropSpring(reduced = false): Transition {
  return reduced ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 32, mass: 0.8 };
}

/** Lift (picked up / being dragged) and drop (back on the table). */
export const liftVariants: Variants = {
  resting: { y: 0, scale: 1, rotate: 0, boxShadow: shadow.card },
  lifted: { y: -8, scale: 1.03, rotate: -1.2, boxShadow: shadow.lifted },
};

/** Where a card slides to when filed, relative to its current position (px). */
export interface FileTarget {
  x: number;
  y: number;
}

/** Slide-to-file: the card shrinks and slides toward its tab, then fades out. */
export const fileVariants: Variants = {
  resting: { x: 0, y: 0, scale: 1, opacity: 1 },
  filed: (target: FileTarget | undefined) => ({
    x: target?.x ?? 0,
    y: target?.y ?? 0,
    scale: 0.25,
    opacity: 0,
  }),
};
