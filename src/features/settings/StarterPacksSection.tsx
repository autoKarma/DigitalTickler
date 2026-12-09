import { PackList } from '@features/packs/PackList';
import styles from './Settings.module.css';

/** Starter packs (part 11.5, D-187): ready-made routines, room lists and a week plan. */
export function StarterPacksSection() {
  return (
    <section className={styles.section} aria-labelledby="settings-packs">
      <h2 id="settings-packs" className={styles.heading} tabIndex={-1}>
        Starter packs
      </h2>
      <p className={styles.hint}>
        Ready-made cards from the Sidetracked Home Executive. Look inside, untick what you don’t
        want, and add the rest.
      </p>
      <PackList />
    </section>
  );
}
