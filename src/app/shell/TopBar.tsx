import { useCallback, useMemo, useState } from 'react';
import { CardBoxOverlay } from '@features/cardBox/CardBoxOverlay';
import { boxSections, useAppStore } from '@state/index';
import { PlusIcon } from '@ui/icons/icons';
import { MiniCardBox } from '@ui/MiniCardBox/MiniCardBox';
import { hrefFor, type PlainRoute, type Route } from '../router';
import styles from './TopBar.module.css';

const NAV: { route: PlainRoute; label: string; also?: Route[] }[] = [
  { route: 'today', label: 'Today' },
  // Cards/Zones (part 8.1, D-162): the card list and the zones open from its landing page.
  { route: 'cards', label: 'Cards/Zones', also: ['cards/all', 'zones', 'zone', 'zone-review'] },
  { route: 'settings', label: 'Settings' },
];

/**
 * The bar across the top of every screen: the mini card box at the top left (WL 8.1),
 * showing the user's own tab dividers and cards, "+ New card", and links to the other
 * screens.
 */
export function TopBar({ route }: { route: Route }) {
  const settings = useAppStore((s) => s.settings);
  const categories = useAppStore((s) => s.categories);
  const cards = useAppStore((s) => s.cards);
  const today = useAppStore((s) => s.today);
  const sections = useMemo(
    () => boxSections(settings, categories, cards, today),
    [settings, categories, cards, today],
  );
  /** The card box blown up front and center, to open a folder (part 6.4). */
  const [boxOpen, setBoxOpen] = useState(false);
  const closeBox = useCallback(() => {
    setBoxOpen(false);
  }, []);

  return (
    <header className={styles.bar}>
      <MiniCardBox
        label="Card box"
        sections={sections}
        width={56}
        onSelect={() => {
          setBoxOpen(true);
        }}
      />
      <CardBoxOverlay open={boxOpen} onClose={closeBox} />
      <nav aria-label="Main" className={styles.nav}>
        <a
          href={hrefFor('new')}
          className={styles.newCard}
          aria-current={route === 'new' ? 'page' : undefined}
        >
          <PlusIcon size="1.1em" />
          New card
        </a>
        {NAV.map((item) => (
          <a
            key={item.route}
            href={hrefFor(item.route)}
            className={styles.link}
            aria-current={
              route === item.route || item.also?.includes(route) === true ? 'page' : undefined
            }
          >
            {item.label}
          </a>
        ))}
      </nav>
    </header>
  );
}
