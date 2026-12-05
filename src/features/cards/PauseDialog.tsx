import { useState } from 'react';
import type { Card } from '@domain/model';
import { Button } from '@ui/Button/Button';
import { Sheet } from '@ui/Sheet/Sheet';
import styles from './Cards.module.css';

export interface PauseDialogProps {
  /** The daily and recurring cards the move would pause (`wouldPause`), in order. */
  cards: readonly Card[];
  /** Where they are moving, e.g. "Saturday", "Someday". */
  where: string;
  /** The move has a day the cards come back on (false: Someday). */
  dated: boolean;
  /** The ids of the cards to pause; the others stay where they are. */
  onDone: (pause: ReadonlySet<string>) => void;
  /** Nothing moves. */
  onCancel: () => void;
}

/**
 * Moving repeating cards pauses them (D-136): asked card by card, first one first, with
 * Pause or Don't move and "Do this for the rest".
 */
export function PauseDialog({ cards, where, dated, onDone, onCancel }: PauseDialogProps) {
  const [step, setStep] = useState(0);
  const [pause, setPause] = useState<ReadonlySet<string>>(new Set());
  const [forRest, setForRest] = useState(false);
  const card = cards[step];
  if (!card) return null;
  const title = card.title || 'Untitled';
  const rest = cards.length - step - 1;

  const decide = (pauseIt: boolean) => {
    const decided = forRest ? cards.slice(step) : [card];
    const next = new Set(pause);
    for (const c of decided) {
      if (pauseIt) next.add(c.id);
      else next.delete(c.id);
    }
    if (forRest || rest === 0) onDone(next);
    else {
      setPause(next);
      setStep(step + 1);
    }
  };

  return (
    <Sheet
      title={`Pause “${title}”?`}
      text={
        dated
          ? `It repeats. Moving it to ${where} pauses it, and its metrics, until then.`
          : `It repeats. Moving it to ${where} pauses it, and its metrics, until you move it to a day.`
      }
      onClose={onCancel}
    >
      {cards.length > 1 && (
        <p className={styles.count}>
          Repeating card {String(step + 1)} of {String(cards.length)}
        </p>
      )}
      {rest > 0 && (
        <label className={styles.option}>
          <input
            type="checkbox"
            checked={forRest}
            onChange={(event) => {
              setForRest(event.target.checked);
            }}
          />
          <span>
            Do this for the rest ({rest === 1 ? '1 more card' : `${String(rest)} more cards`})
          </span>
        </label>
      )}
      <div className={styles.choiceRow}>
        <Button
          variant="primary"
          onClick={() => {
            decide(true);
          }}
        >
          Pause
        </Button>
        <Button
          onClick={() => {
            decide(false);
          }}
        >
          Don’t move
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}
