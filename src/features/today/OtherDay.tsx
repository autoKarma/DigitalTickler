/**
 * A day before or after today, on the Today screen (part 13.5, D-198, D-200). A past day
 * shows what was done, skipped and left unmarked; a day ahead shows the cards that come up
 * then, laid out by area as on Today, without daily cards or routines. Both read-only in
 * this part: tapping a card opens it.
 */
import { useMemo, useRef } from 'react';
import { typeName } from '@domain/cards/typeOptions';
import { cardTableOrder, futureDayCards, pastDay } from '@domain/advance';
import { kindOf, type Card, type LocalDate } from '@domain/model';
import { hrefForCard } from '@app/router';
import { CardMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { useAppStore } from '@state/index';
import { CardSlot, CardSlotGrid } from '@ui/CardSlotGrid/CardSlotGrid';
import { MiniCard } from '@ui/MiniCard/MiniCard';
import { TodayCard } from './TodayCard';
import { useTableFit } from './useTableFit';
import styles from './Today.module.css';

const open = (card: Card) => {
  window.location.hash = hrefForCard(card.id);
};

export function OtherDay({ date, today }: { date: LocalDate; today: LocalDate }) {
  return date < today ? <PastDay date={date} today={today} /> : <FutureDay date={date} />;
}

function PastDay({ date, today }: { date: LocalDate; today: LocalDate }) {
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const records = useAppStore((s) => s.pastRecords);
  const day = useMemo(
    () => pastDay({ cards, categories, records, date, today }),
    [cards, categories, records, date, today],
  );
  const section = (title: string, list: readonly Card[], none: string) => (
    <section className={styles.daySection} aria-label={title}>
      <h2>
        {title}
        {list.length > 0 && <span className={styles.dayCount}> · {list.length}</span>}
      </h2>
      {list.length === 0 ? (
        <p className={styles.sheetNone}>{none}</p>
      ) : (
        <ul className={styles.dayList}>
          {list.map((card) => (
            <li key={card.id}>
              <MiniCard
                categoryId={card.categoryId}
                tabId={card.tabId}
                color={card.color}
                title={card.title}
                width={96}
                onSelect={() => {
                  open(card);
                }}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
  return (
    <div className={styles.pastDay}>
      {section('Done', day.done, 'Nothing done.')}
      {section('Skipped', day.skipped, 'Nothing skipped.')}
      {section('Not marked', day.unmarked, 'Nothing left unmarked.')}
    </div>
  );
}

function FutureDay({ date }: { date: LocalDate }) {
  const cards = useAppStore((s) => s.cards);
  const categories = useAppStore((s) => s.categories);
  const settings = useAppStore((s) => s.settings);
  const today = useAppStore((s) => s.today);
  /** The cards, each with its area and whether it is the area's first (D-182). */
  const coming = useMemo(() => {
    const placed = futureDayCards({ cards, categories, date, today }).map((card) => ({
      card,
      part: cardTableOrder(card, categories).spot?.part,
    }));
    return placed.map((entry, i) => ({ ...entry, first: entry.part !== placed[i - 1]?.part }));
  }, [cards, categories, date, today]);
  const area = useRef<HTMLDivElement>(null);
  const fit = useTableFit(area, settings.cardsPerView);

  return (
    <div ref={area} className={styles.table}>
      {coming.length === 0 ? (
        <p className={styles.empty}>Nothing comes up on this day.</p>
      ) : (
        <CardSlotGrid label="Cards on this day" fit={fit} areas="shown">
          {coming.map(({ card, part, first }) => {
            return (
              <CardSlot
                key={card.id}
                area={part}
                areaLabel={first && part ? settings.dayPartNames[part] : undefined}
              >
                <div className={styles.slotCard}>
                  <TodayCard
                    card={card}
                    kind={kindOf(card.categoryId, categories) ?? 'oneTime'}
                    categoryLabel={typeName(card, categories, settings.mode)}
                    onComplete={() => undefined}
                    onSkip={() => undefined}
                    onEdit={() => {
                      open(card);
                    }}
                    disabled
                    metrics={<CardMetricsStrip card={card} />}
                  />
                </div>
              </CardSlot>
            );
          })}
        </CardSlotGrid>
      )}
    </div>
  );
}
