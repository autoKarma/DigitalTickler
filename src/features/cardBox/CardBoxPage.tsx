import { Page } from '@ui/Page/Page';
import { CardBoxPicker } from './CardBoxPicker';
import styles from './CardBox.module.css';

/** The whole card box (WL 3): tap a tab to open that folder (part 6.4). */
export default function CardBoxPage() {
  return (
    <Page title="Card box">
      <p className={styles.hint}>Tap a tab to open it.</p>
      <CardBoxPicker margin={32} />
    </Page>
  );
}
