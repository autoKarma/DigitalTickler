import { useState } from 'react';
import { STARTER_PACKS, type StarterPack } from '@domain/packs';
import { Button } from '@ui/Button/Button';
import { PackSheet } from './PackSheet';
import styles from './Packs.module.css';

/** The starter packs, each with a button that opens its preview (part 11.5, D-187). */
export function PackList({ onAdded }: { onAdded?: (() => void) | undefined }) {
  const [open, setOpen] = useState<StarterPack | null>(null);
  return (
    <>
      <ul className={styles.list}>
        {STARTER_PACKS.map((pack) => (
          <li key={pack.id} className={styles.pack}>
            <span>
              <span className={styles.packName}>{pack.name}</span>
              <span className={styles.packText}>{pack.description}</span>
            </span>
            <Button
              aria-label={`Look inside “${pack.name}”`}
              onClick={() => {
                setOpen(pack);
              }}
            >
              Look inside
            </Button>
          </li>
        ))}
      </ul>
      {open && (
        <PackSheet
          pack={open}
          onClose={() => {
            setOpen(null);
          }}
          onAdded={onAdded}
        />
      )}
    </>
  );
}
