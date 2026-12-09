import { useDroppable } from '@dnd-kit/core';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { DAY_PARTS, type DayPart, type DayPartNames } from '@domain/model';
import { dragLabel } from '@ui/dnd/announcements';
import { transitionFor } from '@ui/motion/presets';
import { AREA_DROP } from './areas';
import styles from './AreaBars.module.css';

/**
 * While a card is carried on Today, three bars down the left edge, one per area (D-182,
 * D-184): dropped on one, the card goes to the end of that area. On a phone the folders
 * cover the right of the table, so these are always within reach.
 */
export function AreaBars({ shown, names }: { shown: boolean; names: DayPartNames }) {
  const reduced = useReducedMotion() ?? false;
  return (
    <AnimatePresence>
      {shown && (
        <motion.div
          key="bars"
          className={styles.bars}
          data-testid="area-bars"
          initial={{ x: '-100%' }}
          animate={{ x: 0 }}
          exit={{ x: '-100%' }}
          transition={transitionFor('base', 'enter', reduced)}
        >
          {DAY_PARTS.map((part) => (
            <Bar key={part} part={part} name={names[part]} />
          ))}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Bar({ part, name }: { part: DayPart; name: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: `${AREA_DROP}${part}`, data: dragLabel(name) });
  return (
    <div
      ref={setNodeRef}
      className={styles.bar}
      data-area={part}
      data-over={isOver || undefined}
      data-testid={`area-bar-${part}`}
    >
      <span className={styles.name}>{name}</span>
    </div>
  );
}
