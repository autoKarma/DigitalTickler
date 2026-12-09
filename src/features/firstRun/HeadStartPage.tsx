import { useState } from 'react';
import { PackList } from '@features/packs/PackList';
import { Button } from '@ui/Button/Button';
import styles from './FirstRunPage.module.css';

/**
 * The first run's optional last step (part 11.5b, D-187): the starter packs, with Skip.
 * Once a pack is added, the button reads "Go to Today".
 */
export function HeadStartPage({ onDone }: { onDone: () => void }) {
  const [added, setAdded] = useState(false);
  return (
    <main className={styles.page}>
      <h1 tabIndex={-1}>Want a head start?</h1>
      <p className={styles.lede}>
        Add some ready-made cards from the Sidetracked Home Executive, or skip this and start with
        an empty box. The packs are in Settings too.
      </p>
      <div className={styles.packs}>
        <PackList
          onAdded={() => {
            setAdded(true);
          }}
        />
      </div>
      <Button variant={added ? 'primary' : 'secondary'} onClick={onDone}>
        {added ? 'Go to Today' : 'Skip'}
      </Button>
    </main>
  );
}
