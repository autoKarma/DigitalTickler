import { useEffect, useId, useRef, useState } from 'react';
import {
  moveTargets,
  type CategoryEditProblem,
  type CategoryResult,
} from '@domain/cards/categories';
import { CARD_KINDS, type CardKind, type Category, type Frequency } from '@domain/model';
import { Button } from '@ui/Button/Button';
import { CardColorPicker } from '@ui/CardColorPicker/CardColorPicker';
import { Sheet } from '@ui/Sheet/Sheet';
import { cardColorPresets, defaultCategoryColors } from '@ui/tokens/palette';
import { cardsCount, FREQUENCY_LABELS, NAME_PROBLEMS } from './wording';
import styles from './Settings.module.css';

export interface CardTypeDraft {
  name: string;
  kind: CardKind;
  /** null: the theme's default (built-in types only). */
  color: string | null;
  defaultFrequency: Frequency | null;
}

export interface CardTypeSheetProps {
  /** The type being edited; undefined: a new one. */
  category?: Category | undefined;
  categories: readonly Category[];
  /** Cards of this type (all of them), and how many have their own color (D-141). */
  cardCount: number;
  ownColorCount: number;
  onSave: (draft: CardTypeDraft) => Promise<CategoryResult>;
  /** Deletes the type, moving its cards to `toId` (D-154). */
  onDelete: (toId: string) => void;
  onClose: () => void;
}

/** A first color for a new type: the first pastel no type uses yet. */
function freshColor(categories: readonly Category[]): string {
  const used = new Set(
    categories.map((c) =>
      (c.color ?? defaultCategoryColors[c.id as keyof typeof defaultCategoryColors]).toLowerCase(),
    ),
  );
  const pastels = cardColorPresets.slice(0, 12);
  return (pastels.find((p) => !used.has(p.color)) ?? pastels[0] ?? { color: '#f9d5df' }).color;
}

/**
 * Adds or edits a card type (part 7.3b; D-152–D-154): name (own types), what it works like
 * (new types), color, default frequency (repeating types), and delete with its cards moved.
 */
export function CardTypeSheet({
  category,
  categories,
  cardCount,
  ownColorCount,
  onSave,
  onDelete,
  onClose,
}: CardTypeSheetProps) {
  const ids = { name: useId(), kind: useId(), freq: useId(), move: useId(), problem: useId() };
  const builtIn = category?.builtIn ?? false;
  const [draft, setDraft] = useState<CardTypeDraft>(() =>
    category
      ? {
          name: category.name,
          kind: category.kind,
          color: category.color,
          defaultFrequency: category.defaultFrequency,
        }
      : { name: '', kind: 'oneTime', color: freshColor(categories), defaultFrequency: null },
  );
  const [problem, setProblem] = useState<CategoryEditProblem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const confirm = useRef<HTMLDivElement>(null);
  // The question about the cards can be below the fold on a phone: bring it into view.
  useEffect(() => {
    const box = confirm.current;
    // jsdom has no scrollIntoView.
    if (deleting && box && 'scrollIntoView' in box) box.scrollIntoView({ block: 'nearest' });
  }, [deleting]);
  const targets = category ? moveTargets(category, categories) : [];
  const [moveTo, setMoveTo] = useState(targets[0]?.id ?? '');
  const kindName = (kind: CardKind) => categories.find((c) => c.id === kind)?.name ?? kind;
  const change = (changes: Partial<CardTypeDraft>) => {
    setProblem(null);
    setDraft((d) => ({ ...d, ...changes }));
  };

  const save = async () => {
    const result = await onSave(draft);
    if (result.ok) onClose();
    else setProblem(result.problem);
  };

  const title = category ? `${category.name} cards` : 'New card type';
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className={styles.sheetForm}
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {!builtIn && (
          <div className={styles.field}>
            <label htmlFor={ids.name} className={styles.label}>
              Name
            </label>
            <input
              id={ids.name}
              className={styles.input}
              value={draft.name}
              autoComplete="off"
              aria-invalid={problem?.startsWith('name') === true}
              aria-describedby={problem ? ids.problem : undefined}
              onChange={(event) => {
                change({ name: event.target.value });
              }}
            />
          </div>
        )}
        {!category && (
          <div className={styles.field}>
            <label htmlFor={ids.kind} className={styles.label}>
              Works like
            </label>
            <select
              id={ids.kind}
              className={styles.select}
              value={draft.kind}
              onChange={(event) => {
                const kind = event.target.value as CardKind;
                change({ kind, ...(kind !== 'recurring' && { defaultFrequency: null }) });
              }}
            >
              {CARD_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {kindName(kind)}
                </option>
              ))}
            </select>
            <span className={styles.hint}>
              Its cards are filed, repeat and show metrics like {kindName(draft.kind)} cards. This
              can’t be changed later.
            </span>
          </div>
        )}
        {draft.kind === 'recurring' && (
          <div className={styles.field}>
            <label htmlFor={ids.freq} className={styles.label}>
              New cards repeat
            </label>
            <select
              id={ids.freq}
              className={styles.select}
              value={draft.defaultFrequency ?? ''}
              onChange={(event) => {
                change({ defaultFrequency: (event.target.value || null) as Frequency | null });
              }}
            >
              {(Object.keys(FREQUENCY_LABELS) as (Frequency | '')[]).map((freq) => (
                <option key={freq} value={freq}>
                  {FREQUENCY_LABELS[freq]}
                </option>
              ))}
            </select>
            <span className={styles.hint}>
              Starts from the day the card is made. You can still change it on the card.
            </span>
          </div>
        )}
        <CardColorPicker
          legend="Color"
          value={draft.color}
          defaultLabel="Default"
          typeColor={
            builtIn && category
              ? defaultCategoryColors[category.id as keyof typeof defaultCategoryColors]
              : undefined
          }
          noDefault={!builtIn}
          onChange={(color) => {
            change({ color });
          }}
        />
        {ownColorCount > 0 && (
          <p className={styles.hint}>
            {ownColorCount === 1
              ? '1 card of this type has its own color and keeps it.'
              : `${String(ownColorCount)} cards of this type have their own color and keep it.`}{' '}
            To change them, select them on the Cards page and pick More, then Color.
          </p>
        )}
        {problem && (
          <p id={ids.problem} className={styles.problem} role="alert">
            {NAME_PROBLEMS[problem]}
          </p>
        )}
        <div className={styles.sheetActions}>
          <Button type="submit" variant="primary">
            {category ? 'Save' : 'Add type'}
          </Button>
          <Button type="button" variant="quiet" onClick={onClose}>
            Cancel
          </Button>
        </div>
      </form>

      {category && !builtIn && (
        <div ref={confirm} className={styles.danger}>
          {!deleting ? (
            <Button
              variant="quiet"
              onClick={() => {
                setDeleting(true);
              }}
            >
              Delete this type…
            </Button>
          ) : (
            <>
              {cardCount > 0 && (
                <div className={styles.field}>
                  <label htmlFor={ids.move}>
                    {cardsCount(cardCount)} {cardCount === 1 ? 'is' : 'are'} {category.name}. Move{' '}
                    {cardCount === 1 ? 'it' : 'them'} to:
                  </label>
                  <select
                    id={ids.move}
                    className={styles.select}
                    value={moveTo}
                    onChange={(event) => {
                      setMoveTo(event.target.value);
                    }}
                  >
                    {targets.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className={styles.sheetActions}>
                <Button
                  variant="danger"
                  onClick={() => {
                    onDelete(moveTo);
                  }}
                >
                  {cardCount > 0
                    ? `Delete and move ${cardsCount(cardCount)}`
                    : `Delete ${category.name}`}
                </Button>
                <Button
                  variant="quiet"
                  onClick={() => {
                    setDeleting(false);
                  }}
                >
                  Keep it
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
