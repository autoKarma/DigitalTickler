import { motion, useReducedMotion } from 'framer-motion';
import { useState } from 'react';
import { hrefFor } from '@app/router';
import { Page } from '@ui/Page/Page';
import { categorySwatch } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import styles from './CardsZones.module.css';

/**
 * Cards/Zones (part 8.1, D-162): two halves side by side on every screen size (WL 7.2.2).
 * Each is simple: a picture, a name and one line. The pages they open have the room.
 */
export default function CardsZonesPage() {
  const [replay, setReplay] = useState(0);
  const again = () => {
    setReplay((n) => n + 1);
  };
  return (
    <Page title="Cards/Zones">
      <nav className={styles.halves} aria-label="Cards or zones">
        <a className={styles.half} href={hrefFor('cards/all')}>
          <OneCard />
          <span className={styles.name}>Cards</span>
          <span className={styles.line}>Every card, to find and change</span>
        </a>
        <a className={styles.half} href={hrefFor('zones')} onMouseEnter={again} onFocus={again}>
          <CardsIntoGroups replay={replay} />
          <span className={styles.name}>Zones</span>
          <span className={styles.line}>Lists of tasks for one area or group</span>
        </a>
      </nav>
    </Page>
  );
}

/** A single index card, with a title and a few lines of notes. */
function OneCard() {
  return (
    <span className={styles.picture} aria-hidden="true">
      <span className={styles.bigCard}>
        <span className={styles.bigTitle} />
        <span className={styles.bigLine} />
        <span className={styles.bigLine} />
      </span>
    </span>
  );
}

/** Three groups of four: the type colors each group is drawn in. */
const GROUPS = ['daily', 'recurring', 'idea'] as const;
const PER_GROUP = 4;
/** Where each card starts, scattered: x, y (px in the 132 × 92 picture) and a tilt. */
const SCATTER: readonly (readonly [number, number, number])[] = [
  [4, 6, -14],
  [70, 58, 10],
  [38, 30, 6],
  [96, 4, -8],
  [18, 60, 12],
  [58, 10, -4],
  [100, 40, 16],
  [30, 2, 9],
  [76, 28, -12],
  [6, 34, 4],
  [50, 62, -10],
  [94, 66, 7],
];

/**
 * Cards drift in and settle into neat groups, only their top edges peeking out, as zones
 * group cards together (D-162). Plays when the screen opens and again on hover or focus;
 * with reduced motion the groups are simply there.
 */
function CardsIntoGroups({ replay }: { replay: number }) {
  const theme = useTheme();
  const reduced = useReducedMotion() ?? false;
  return (
    <span className={styles.picture} aria-hidden="true">
      {GROUPS.flatMap((group, g) => {
        const swatch = categorySwatch(theme, group);
        return Array.from({ length: PER_GROUP }, (_, i) => {
          const n = g * PER_GROUP + i;
          const [sx, sy, tilt] = SCATTER[n] ?? [0, 0, 0];
          // Each group a stack: the cards behind sit a little higher, so their edges show.
          const end = { x: 6 + g * 42, y: 58 - (PER_GROUP - 1 - i) * 7, rotate: 0 };
          return (
            <motion.span
              key={`${String(replay)}-${String(n)}`}
              className={styles.smallCard}
              style={{ background: swatch.paper, borderColor: swatch.edge, zIndex: i }}
              initial={reduced ? false : { x: sx, y: sy, rotate: tilt, opacity: 0 }}
              animate={{ ...end, opacity: 1 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : { duration: 0.6, delay: 0.1 + i * 0.12 + g * 0.05, ease: [0.2, 0, 0, 1] }
              }
            />
          );
        });
      })}
    </span>
  );
}
