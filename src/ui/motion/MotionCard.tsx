import { motion, useReducedMotion } from 'framer-motion';
import type { ReactNode } from 'react';
import { dropSpring, fileVariants, liftVariants, transitionFor, type FileTarget } from './presets';

export type MotionCardState = 'resting' | 'lifted' | 'filed';

export interface MotionCardProps {
  state?: MotionCardState;
  /** Offset to slide to when `state` is "filed". */
  fileTo?: FileTarget;
  /**
   * Shared-layout id. Rendering a MiniCard wrapper with the same id elsewhere animates the
   * card shrinking into it (miniaturize) and back.
   */
  layoutId?: string;
  /**
   * With a `layoutId`: 'position' animates only where the card moves, not its size, so a
   * card that grows or shrinks (a routine card, D-108) never shows squashed text.
   */
  layoutMode?: true | 'position';
  onAnimationComplete?: () => void;
  className?: string | undefined;
  children: ReactNode;
}

/** Wraps a card and animates lift/drop, slide-to-file and miniaturize. */
export function MotionCard({
  state = 'resting',
  fileTo,
  layoutId,
  layoutMode = true,
  onAnimationComplete,
  className,
  children,
}: MotionCardProps) {
  const reduced = useReducedMotion() ?? false;
  const transition =
    state === 'lifted'
      ? transitionFor('fast', 'enter', reduced)
      : state === 'filed'
        ? transitionFor('slow', 'exit', reduced)
        : dropSpring(reduced);

  return (
    <motion.div
      className={className}
      layout={layoutId === undefined ? false : layoutMode}
      {...(layoutId === undefined ? {} : { layoutId })}
      custom={fileTo}
      variants={state === 'filed' ? fileVariants : liftVariants}
      initial={false}
      animate={state}
      transition={{ ...transition, layout: transitionFor('base', 'standard', reduced) }}
      data-motion-state={state}
      {...(onAnimationComplete === undefined ? {} : { onAnimationComplete })}
    >
      {children}
    </motion.div>
  );
}
