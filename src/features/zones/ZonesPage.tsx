import { useMemo } from 'react';
import { hrefFor, hrefForZone, NEW_ZONE } from '@app/router';
import { sortZones, zoneSummary, zoneSummaryText } from '@domain/zones';
import { useAppStore } from '@state/index';
import { Page } from '@ui/Page/Page';
import styles from './Zones.module.css';

/**
 * The zones (parts 8.1–8.2, D-162, D-163): each zone's name and how many of its tasks have
 * cards; tap one to open it, or "+ New zone".
 */
export default function ZonesPage() {
  const zones = useAppStore((s) => s.zones);
  const cards = useAppStore((s) => s.cards);
  const cardIds = useMemo(() => new Set(cards.map((c) => c.id)), [cards]);
  const sorted = useMemo(() => sortZones(zones), [zones]);
  return (
    <Page
      title="Zones"
      back={{ href: hrefFor('cards'), label: 'Cards/Zones' }}
      actions={
        <a className={styles.newZone} href={hrefForZone(NEW_ZONE)}>
          + New zone
        </a>
      }
    >
      {sorted.length === 0 ? (
        <div className={styles.empty}>
          <p>No zones yet.</p>
          <p>
            A zone is a list of tasks for one area or group, like the kitchen, the car or a club you
            run. Write the tasks once, and each one becomes a card.
          </p>
        </div>
      ) : (
        <ul className={styles.list} aria-label="Zones">
          {sorted.map((zone) => (
            <li key={zone.id}>
              <a className={styles.zoneRow} href={hrefForZone(zone.id)}>
                <span
                  className={styles.dot}
                  style={zone.color === null ? undefined : { background: zone.color }}
                  aria-hidden="true"
                />
                <span className={styles.zoneName}>{zone.name}</span>
                <span className={styles.summary}>
                  {zoneSummaryText(zoneSummary(zone, cardIds))}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
