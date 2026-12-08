import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { carryVariants, transitionFor } from './presets';

/**
 * The card being carried (11.1, D-179): picked up from the table, it rises a little, grows
 * a touch and tilts. Put it inside a `DragOverlay`, in an element that gives the shadow.
 */
export function CarriedCard({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion() ?? false;
  return (
    <motion.div
      variants={carryVariants}
      initial={reduced ? 'lifted' : 'resting'}
      animate="lifted"
      transition={transitionFor('fast', 'enter', reduced)}
      style={{ willChange: 'transform' }}
      data-motion-state="lifted"
    >
      {children}
    </motion.div>
  );
}
