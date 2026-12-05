import type { MetricsChoice } from '@domain/cards/bulk';
import type { Card } from '@domain/model';
import { Button } from '@ui/Button/Button';
import { Sheet } from '@ui/Sheet/Sheet';
import { cardCount } from './bulkMessages';
import { ChoiceButton } from './ChoiceButton';
import styles from './Cards.module.css';

export interface MetricsSheetProps {
  /** The selected cards. */
  cards: readonly Card[];
  /** Whether metrics are on in Settings. */
  settingsOn: boolean;
  onApply: (choice: MetricsChoice) => void;
  onClose: () => void;
}

const choiceOf = (card: Card): MetricsChoice =>
  card.metrics?.enabled === undefined ? 'settings' : card.metrics.enabled ? 'on' : 'off';

/** Metrics on, off or as in Settings for the selected cards (part 7.2d, D-141). */
export function MetricsSheet({ cards, settingsOn, onApply, onClose }: MetricsSheetProps) {
  const first = cards[0];
  const now =
    first !== undefined && cards.every((c) => choiceOf(c) === choiceOf(first))
      ? choiceOf(first)
      : undefined;
  const choice = (value: MetricsChoice, label: string, detail: string) => (
    <ChoiceButton
      label={label}
      detail={detail}
      pressed={now === value}
      onClick={() => {
        onApply(value);
      }}
    />
  );
  return (
    <Sheet
      title={`Metrics for ${cardCount(cards.length)}`}
      text="The strip of squares along the bottom of a card."
      onClose={onClose}
    >
      <div className={styles.choiceList}>
        {choice('on', 'On', 'Show the strip on these cards.')}
        {choice('off', 'Off', 'Hide it on these cards.')}
        {choice(
          'settings',
          'As in Settings',
          `Do what Settings says (now ${settingsOn ? 'on' : 'off'}).`,
        )}
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}
