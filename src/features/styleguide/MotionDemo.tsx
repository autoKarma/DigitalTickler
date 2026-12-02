import { LayoutGroup } from 'framer-motion';
import { useRef, useState } from 'react';
import { Button } from '@ui/Button/Button';
import { IndexCard } from '@ui/IndexCard/IndexCard';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { MotionCard, type MotionCardState } from '@ui/motion/MotionCard';
import { TabDivider } from '@ui/TabDivider/TabDivider';
import styles from './StyleguidePage.module.css';

/** Interactive demo of lift/drop, slide-to-file and miniaturize. */
export function MotionDemo() {
  const [state, setState] = useState<MotionCardState>('resting');
  const [mini, setMini] = useState(false);
  const [fileTo, setFileTo] = useState({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const tabRef = useRef<HTMLDivElement>(null);

  const file = () => {
    const card = cardRef.current?.getBoundingClientRect();
    const tab = tabRef.current?.getBoundingClientRect();
    if (card !== undefined && tab !== undefined) {
      setFileTo({
        x: tab.left + tab.width / 2 - (card.left + card.width / 2),
        y: tab.top - (card.top + card.height / 2),
      });
    }
    setState('filed');
  };

  return (
    <LayoutGroup>
      <div className={styles.motionControls}>
        <Button
          size="small"
          aria-pressed={state === 'lifted'}
          disabled={mini || state === 'filed'}
          onClick={() => {
            setState(state === 'lifted' ? 'resting' : 'lifted');
          }}
        >
          {state === 'lifted' ? 'Drop' : 'Lift'}
        </Button>
        <Button size="small" disabled={mini || state === 'filed'} onClick={file}>
          File it
        </Button>
        <Button
          size="small"
          disabled={state === 'filed'}
          onClick={() => {
            setState('resting');
            setMini(!mini);
          }}
        >
          {mini ? 'Bring back' : 'Miniaturize'}
        </Button>
        <Button
          size="small"
          variant="quiet"
          onClick={() => {
            setState('resting');
            setMini(false);
          }}
        >
          Reset
        </Button>
      </div>
      <div className={styles.motionStage}>
        <div className={styles.motionCard} ref={cardRef}>
          {!mini && (
            <MotionCard state={state} fileTo={fileTo} layoutId="demo-card">
              <IndexCard categoryId="daily" categoryLabel="Daily" title="Make the bed" />
            </MotionCard>
          )}
        </div>
        <div className={styles.motionSide}>
          <div ref={tabRef}>
            <TabDivider label="Tomorrow" colorId="day" />
          </div>
          <div className={styles.miniTray} aria-label="Completed">
            {mini && (
              <MotionCard layoutId="demo-card">
                <MiniCard categoryId="daily" title="Make the bed" />
              </MotionCard>
            )}
          </div>
        </div>
      </div>
    </LayoutGroup>
  );
}
