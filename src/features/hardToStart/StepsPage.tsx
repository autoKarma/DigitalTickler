import { useId, useState } from 'react';
import { cardIdFromHash, hrefFor, useHash } from '@app/router';
import { kindOf } from '@domain/model';
import { useAppStore } from '@state/index';
import { Button } from '@ui/Button/Button';
import { Page } from '@ui/Page/Page';
import { stepTitles } from './stepTitles';
import styles from './Steps.module.css';

const back = { href: hrefFor('today'), label: 'Today' };

/**
 * "Yes, make it a series of tasks" (WL 8.10.3; part 9.3, D-170): type the smaller steps,
 * one per line. Each becomes a one-time card behind Next week, so the user gets a clean shot
 * at deciding when to start. A one-time card is then finished; a repeating one keeps going.
 */
export default function StepsPage() {
  const hash = useHash();
  const id = cardIdFromHash(hash);
  const card = useAppStore((s) => s.cards.find((c) => c.id === id));
  const categories = useAppStore((s) => s.categories);
  const breakIntoSteps = useAppStore((s) => s.breakIntoSteps);
  const undoBreakIntoSteps = useAppStore((s) => s.undoBreakIntoSteps);
  const showToast = useAppStore((s) => s.showToast);
  // Classic has no Next week tab: the steps go a week from today (D-172).
  const where = useAppStore((s) =>
    s.settings.mode === 'classic' ? 'a week from today' : 'in Next week',
  );
  const [text, setText] = useState('');
  const [making, setMaking] = useState(false);
  const fieldId = useId();
  const hintId = useId();

  if (card?.status !== 'active') {
    return (
      <Page title="Break into steps" back={back}>
        <p className={styles.intro}>This card isn’t waiting to be done any more.</p>
      </Page>
    );
  }

  const steps = stepTitles(text);
  const repeating = kindOf(card.categoryId, categories) === 'recurring';

  const make = async () => {
    if (making || steps.length === 0) return;
    setMaking(true);
    const change = await breakIntoSteps(card.id, steps);
    setMaking(false);
    if (!change) return;
    window.location.hash = hrefFor('today');
    showToast({
      message:
        change.steps.length === 1
          ? `Made 1 card ${where}`
          : `Made ${String(change.steps.length)} cards ${where}`,
      actionLabel: 'Undo',
      onAction: () => void undoBreakIntoSteps(change),
    });
  };

  return (
    <Page title={`Break “${card.title}” into steps`} back={back}>
      <p className={styles.intro} id={hintId}>
        Type the smaller steps, one per line. Each becomes a card{' '}
        {where === 'in Next week' ? 'behind Next week' : where}, so you can choose when to start.{' '}
        {repeating
          ? `“${card.title}” keeps repeating as usual.`
          : `“${card.title}” is then marked done.`}
      </p>
      <label className={styles.label} htmlFor={fieldId}>
        Steps
      </label>
      <textarea
        id={fieldId}
        className={styles.field}
        rows={6}
        value={text}
        aria-describedby={hintId}
        placeholder={'Find the forms\nCall the accountant'}
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      <div className={styles.actions}>
        <Button
          variant="primary"
          disabled={steps.length === 0 || making}
          onClick={() => void make()}
        >
          {steps.length === 1 ? 'Make 1 card' : `Make ${String(steps.length)} cards`}
        </Button>
      </div>
    </Page>
  );
}
