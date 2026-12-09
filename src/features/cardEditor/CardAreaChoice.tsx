import { DEFAULT_DAY_PART, kindOf, type Card } from '@domain/model';
import { todayAreaOf, useAppStore } from '@state/index';
import { AreaChoice } from '@ui/AreaChoice/AreaChoice';
import styles from './CardEditor.module.css';

/**
 * The card editor's Time of day row (part 11.4c, D-186), when turned on in Settings. A
 * daily or recurring card keeps its area, saved with the card. A one-time card, idea or
 * project already on today's table moves there at once, for today only (D-151, D-183).
 * A card in a routine lies with its routine, so it has no row.
 */
export function CardAreaChoice({
  card,
  stored,
  onChange,
}: {
  card: Card;
  /** The card as saved; undefined while a new card is written. */
  stored?: Card | undefined;
  onChange: (card: Card) => void;
}) {
  const shown = useAppStore((s) => s.settings.dayPartChoices);
  const names = useAppStore((s) => s.settings.dayPartNames);
  const kind = useAppStore((s) => kindOf(card.categoryId, s.categories));
  const repeating = kind === 'daily' || kind === 'recurring';
  const todayPart = useAppStore((s) =>
    shown && !repeating && stored ? todayAreaOf(s, stored.id) : undefined,
  );
  const arrangeOnTable = useAppStore((s) => s.arrangeOnTable);
  if (!shown || card.routineId !== null) return null;
  if (repeating) {
    return (
      <div className={styles.areaChoice}>
        <AreaChoice
          label="Time of day"
          names={names}
          value={card.dayPart ?? DEFAULT_DAY_PART}
          onChange={(part) => {
            // A new area: at its end, unless it goes back to where it was.
            const back = stored?.dayPart === part;
            onChange({ ...card, dayPart: part, dayPlace: back ? stored.dayPlace : null });
          }}
        />
      </div>
    );
  }
  if (todayPart === undefined || !stored) return null;
  return (
    <div className={styles.areaChoice}>
      <AreaChoice
        label="Time of day (today only)"
        names={names}
        value={todayPart}
        onChange={(part) => void arrangeOnTable(stored.id, part)}
      />
    </div>
  );
}
