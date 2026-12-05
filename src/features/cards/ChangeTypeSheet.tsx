import { useState } from 'react';
import { scheduleConflicts } from '@domain/cards/bulk';
import {
  kindOf,
  recurrenceProblems,
  type Card,
  type Category,
  type CategoryId,
  type LocalDate,
  type RecurrenceRule,
  type Weekday,
} from '@domain/model';
import { RecurrencePicker } from '@features/cardEditor/RecurrencePicker';
import { TypePicker } from '@features/cardEditor/TypePicker';
import { Button } from '@ui/Button/Button';
import { Sheet } from '@ui/Sheet/Sheet';
import { cardCount } from './bulkMessages';
import { ScheduleConflictDialog } from './ScheduleConflictDialog';
import styles from './Cards.module.css';

export interface ChangeTypeSheetProps {
  /** The selected cards. */
  cards: readonly Card[];
  categories: readonly Category[];
  today: LocalDate;
  weekStart: Weekday;
  /** For a recurring type, each card's new rule (null: it keeps its own). */
  onApply: (categoryId: CategoryId, rules: Record<string, RecurrenceRule | null>) => void;
  onClose: () => void;
}

/**
 * Change type for the selected cards (D-135): pick the type; for a recurring one, pick how
 * often once, for every card; if some cards already have a schedule, ask first.
 */
export function ChangeTypeSheet({
  cards,
  categories,
  today,
  weekStart,
  onApply,
  onClose,
}: ChangeTypeSheetProps) {
  const [categoryId, setCategoryId] = useState<CategoryId | null>(null);
  const [rule, setRule] = useState<RecurrenceRule | null>(null);
  const [asking, setAsking] = useState(false);
  const shared = cards.every((c) => c.categoryId === cards[0]?.categoryId)
    ? (cards[0]?.categoryId ?? '')
    : '';
  const conflicts = scheduleConflicts(cards);

  const apply = (id: CategoryId, keep: ReadonlySet<string>, chosen: RecurrenceRule | null) => {
    onApply(id, Object.fromEntries(cards.map((c) => [c.id, keep.has(c.id) ? null : chosen])));
  };

  if (asking && categoryId !== null && rule !== null) {
    return (
      <ScheduleConflictDialog
        conflicts={conflicts}
        total={cards.length}
        rule={rule}
        onDone={(keep) => {
          apply(categoryId, keep, rule);
        }}
        onCancel={onClose}
      />
    );
  }

  if (categoryId !== null) {
    const name = categories.find((c) => c.id === categoryId)?.name ?? '';
    const ready = rule !== null && recurrenceProblems(rule).length === 0;
    return (
      <Sheet
        title={`How often should ${cards.length === 1 ? 'it' : 'they'} repeat?`}
        text={`${cardCount(cards.length)} to ${name}. Pick one schedule for all of them.`}
        onClose={onClose}
      >
        <RecurrencePicker rule={rule} today={today} weekStart={weekStart} onChange={setRule} />
        <div className={styles.choiceRow}>
          <Button
            variant="primary"
            disabled={!ready}
            onClick={() => {
              if (!rule) return;
              if (conflicts.length > 0) setAsking(true);
              else apply(categoryId, new Set(), rule);
            }}
          >
            Change type
          </Button>
          <Button
            onClick={() => {
              setCategoryId(null);
            }}
          >
            Back
          </Button>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={`Change ${cardCount(cards.length)} to…`} onClose={onClose}>
      <TypePicker
        categories={categories}
        value={shared}
        onChange={(id) => {
          if (kindOf(id, categories) === 'recurring') setCategoryId(id);
          else apply(id, new Set(), null);
        }}
      />
      <div className={styles.choiceRow}>
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}
