import { useState } from 'react';
import { goBack, navigate } from '@app/router';
import type { CatchUpItem } from '@domain/advance';
import { kindOf, type Card, type CardKind, type LocalDate } from '@domain/model';
import { addDays } from '@domain/tabs';
import { formatLongDate } from '@features/today/formatDate';
import { pendingCatchUp, useAppStore } from '@state/index';
import { Button } from '@ui/Button/Button';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { Page } from '@ui/Page/Page';
import styles from './CatchUp.module.css';

type Answer = 'completed' | 'skipped';

/** The past days to mark, newest first, each with its cards. */
function byDay(items: readonly CatchUpItem[]): [LocalDate, CatchUpItem[]][] {
  const days = new Map<LocalDate, CatchUpItem[]>();
  for (const item of items) days.set(item.date, [...(days.get(item.date) ?? []), item]);
  return [...days.entries()].sort(([a], [b]) => (a < b ? 1 : -1));
}

/**
 * Catch-up (WL 8.8; D-084): mark what was done or skipped on past days of the last week.
 * One section per day, newest first. Anything left unmarked stays blank on Finish. A missed
 * one-time card is the same card that is still on Today; marking it done here finishes it
 * there too.
 */
export default function CatchUpPage() {
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const pastRecords = useAppStore((s) => s.pastRecords);
  const today = useAppStore((s) => s.today);
  const catchUpFrom = useAppStore((s) => s.catchUpFrom);
  // The list is fixed when the screen opens, so a row stays put once it is answered.
  const [items] = useState(() =>
    pendingCatchUp({ cards, categories, pastRecords, today, catchUpFrom }),
  );
  const answerCatchUp = useAppStore((s) => s.answerCatchUp);
  const finishCatchUp = useAppStore((s) => s.finishCatchUp);
  const undoFinishCatchUp = useAppStore((s) => s.undoFinishCatchUp);
  const showToast = useAppStore((s) => s.showToast);

  const byId = new Map(cards.map((c) => [c.id, c]));
  const answerOf = (item: CatchUpItem): Answer | null => {
    const record = pastRecords.find((r) => r.cardId === item.cardId && r.date === item.date);
    return record && record.outcome !== 'blank' ? record.outcome : null;
  };
  const unanswered = items.filter((item) => answerOf(item) === null).length;

  const finish = async () => {
    const previous = await finishCatchUp();
    if (unanswered > 0) {
      showToast({
        message: 'Unmarked days left blank',
        actionLabel: 'Undo',
        onAction: () => void undoFinishCatchUp(previous),
      });
    }
    navigate('today');
  };

  const dayHeading = (date: LocalDate) =>
    date === addDays(today, -1) ? `Yesterday · ${formatLongDate(date)}` : formatLongDate(date);

  return (
    <Page title="Catch up" subtitle="Mark what you did on past days.">
      {items.length === 0 ? (
        <div className={styles.nothing}>
          <p>Nothing to catch up on.</p>
          <Button variant="primary" onClick={goBack}>
            Back
          </Button>
        </div>
      ) : (
        <>
          {byDay(items).map(([date, dayItems]) => (
            <section key={date} className={styles.day} aria-label={dayHeading(date)}>
              <h2 className={styles.dayHeading}>{dayHeading(date)}</h2>
              <ul className={styles.rows}>
                {dayItems.map((item) => {
                  const card = byId.get(item.cardId);
                  if (!card) return null;
                  return (
                    <Row
                      key={item.cardId}
                      card={card}
                      kind={kindOf(card.categoryId, categories) ?? 'oneTime'}
                      answer={answerOf(item)}
                      onAnswer={(answer) => void answerCatchUp(item, answer)}
                    />
                  );
                })}
              </ul>
            </section>
          ))}
          <div className={styles.footer}>
            <p className={styles.hint}>
              {unanswered === 0
                ? 'All marked.'
                : 'Anything you leave unmarked stays blank. Missed one-time cards stay on Today.'}
            </p>
            <Button variant="primary" onClick={() => void finish()}>
              Finish
            </Button>
          </div>
        </>
      )}
    </Page>
  );
}

function Row({
  card,
  kind,
  answer,
  onAnswer,
}: {
  card: Card;
  kind: CardKind;
  answer: Answer | null;
  onAnswer: (answer: Answer | null) => void;
}) {
  const oneTime = kind === 'oneTime';
  /** Tapping the chosen answer again clears it. */
  const toggle = (choice: Answer) => {
    onAnswer(answer === choice ? null : choice);
  };
  return (
    <li className={styles.row} data-answer={answer ?? undefined}>
      <MiniCard categoryId={card.categoryId} title={card.title} width={64} />
      <div className={styles.what}>
        <span className={styles.title}>{card.title}</span>
        {oneTime && (
          <span className={styles.same}>
            {answer === 'completed' ? 'Done, and off Today' : 'Same card as on Today'}
          </span>
        )}
      </div>
      <div className={styles.answers} role="group" aria-label={`${card.title}: what happened`}>
        <Button
          size="small"
          variant={answer === 'completed' ? 'primary' : 'secondary'}
          aria-pressed={answer === 'completed'}
          onClick={() => {
            toggle('completed');
          }}
        >
          {oneTime ? 'Done that day' : 'Done'}
        </Button>
        {!oneTime && (
          <Button
            size="small"
            variant={answer === 'skipped' ? 'primary' : 'secondary'}
            aria-pressed={answer === 'skipped'}
            onClick={() => {
              toggle('skipped');
            }}
          >
            Skipped
          </Button>
        )}
      </div>
    </li>
  );
}
