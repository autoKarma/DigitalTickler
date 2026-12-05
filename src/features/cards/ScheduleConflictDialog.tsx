import { useState } from 'react';
import type { Card, RecurrenceRule } from '@domain/model';
import { recurrenceSummary } from '@domain/recurrence';
import { Button } from '@ui/Button/Button';
import { Sheet } from '@ui/Sheet/Sheet';
import { cardCount } from './bulkMessages';
import styles from './Cards.module.css';

export interface ScheduleConflictDialogProps {
  /** The selected cards that already have a schedule (`scheduleConflicts`). */
  conflicts: readonly Card[];
  /** How many cards are selected in all. */
  total: number;
  /** The new schedule. */
  rule: RecurrenceRule;
  /** The ids of the cards that keep their own schedule; every other card gets the new one. */
  onDone: (keep: ReadonlySet<string>) => void;
  /** Nothing changes. */
  onCancel: () => void;
}

/**
 * Some selected cards already have a schedule (D-135), like Windows' "replace or skip"
 * dialog: Replace all, Keep theirs, or decide card by card, with "Do this for the rest".
 */
export function ScheduleConflictDialog({
  conflicts,
  total,
  rule,
  onDone,
  onCancel,
}: ScheduleConflictDialogProps) {
  const [step, setStep] = useState<number | null>(null);
  const [keep, setKeep] = useState<ReadonlySet<string>>(new Set());
  const [forRest, setForRest] = useState(false);
  const n = conflicts.length;
  const without = total - n;
  const newSchedule = recurrenceSummary(rule);

  if (step === null) {
    return (
      <Sheet
        title={
          n === total
            ? n === 1
              ? 'This card already has a schedule'
              : `These ${String(n)} cards already have a schedule`
            : `${String(n)} of these ${String(total)} cards already ${n === 1 ? 'has' : 'have'} a schedule`
        }
        text={`The new schedule is “${newSchedule}”.`}
        onClose={onCancel}
      >
        <div className={styles.choiceList}>
          <ChoiceButton
            primary
            label="Replace all"
            detail="Every card gets the new schedule."
            onClick={() => {
              onDone(new Set());
            }}
          />
          <ChoiceButton
            label="Keep theirs"
            detail={
              without === 0
                ? 'They keep their own schedules.'
                : `Only the ${cardCount(without)} without a schedule ${without === 1 ? 'gets' : 'get'} the new one.`
            }
            onClick={() => {
              onDone(new Set(conflicts.map((c) => c.id)));
            }}
          />
          {n > 1 && (
            <ChoiceButton
              label="Let me decide for each"
              detail={`See the ${String(n)} cards one at a time.`}
              onClick={() => {
                setStep(0);
              }}
            />
          )}
          <Button variant="quiet" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </Sheet>
    );
  }

  const card = conflicts[step];
  if (!card) return null;
  const rest = n - step - 1;
  const decide = (keepIt: boolean) => {
    const decided = forRest ? conflicts.slice(step) : [card];
    const next = new Set(keep);
    for (const c of decided) {
      if (keepIt) next.add(c.id);
      else next.delete(c.id);
    }
    if (forRest || rest === 0) onDone(next);
    else {
      setKeep(next);
      setStep(step + 1);
    }
  };

  return (
    <Sheet
      title={`“${card.title || 'Untitled'}” already has a schedule`}
      text={`Card ${String(step + 1)} of ${String(n)}`}
      onClose={onCancel}
    >
      <dl className={styles.compare}>
        <dt>Now</dt>
        <dd>{card.recurrence ? recurrenceSummary(card.recurrence) : '—'}</dd>
        <dt>New</dt>
        <dd>{newSchedule}</dd>
      </dl>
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
            decide(false);
          }}
        >
          Replace
        </Button>
        <Button
          onClick={() => {
            decide(true);
          }}
        >
          Keep
        </Button>
        <Button variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}

function ChoiceButton({
  label,
  detail,
  primary = false,
  onClick,
}: {
  label: string;
  detail: string;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.choice}
      data-primary={primary || undefined}
      onClick={onClick}
    >
      <span className={styles.choiceLabel}>{label}</span>
      <span className={styles.choiceDetail}>{detail}</span>
    </button>
  );
}
