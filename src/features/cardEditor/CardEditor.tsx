import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  editableDetails,
  toggleChecklist,
  type Card,
  type Category,
  type CategoryId,
  type DetailBlock,
  type DetailsEdit,
  type FinishProblemCode,
  type IdGenerator,
  type Problem,
} from '@domain/model';
import { Button } from '@ui/Button/Button';
import { ChecklistIcon } from '@ui/icons/icons';
import { IndexCard } from '@ui/IndexCard/IndexCard';
import { autosize } from '@ui/keyboard/autosize';
import { useKeyboardInset } from '@ui/keyboard/useKeyboardInset';
import { DetailsEditor, type FocusRequest } from './DetailsEditor';
import { FILE_PROBLEM_TEXT } from './messages';
import { TypePicker } from './TypePicker';
import styles from './CardEditor.module.css';

export interface CardEditorProps {
  card: Card;
  categories: readonly Category[];
  newId: IdGenerator;
  onChange: (card: Card) => void;
  /** Presses File; resolves to what is still missing, or nothing when the card was filed. */
  onFile: () => Promise<Problem<FinishProblemCode>[] | null>;
}

/**
 * Writing a card (WL 7.3–7.7): title, details and type. Tab moves from the title through
 * the details to File; the File bar stays above an on-screen keyboard.
 */
export function CardEditor({ card, categories, newId, onChange, onFile }: CardEditorProps) {
  const keyboard = useKeyboardInset();
  const title = useRef<HTMLTextAreaElement | null>(null);
  const [problems, setProblems] = useState<Problem<FinishProblemCode>[]>([]);
  const [focus, setFocus] = useState<FocusRequest | null>(null);
  const [currentLine, setCurrentLine] = useState<string | null>(null);
  const [filing, setFiling] = useState(false);
  const seq = useRef(0);

  // A new card opens ready to type its title.
  useEffect(() => {
    title.current?.focus();
  }, []);

  const blocks = useMemo(() => editableDetails(card.details, { newId }), [card.details, newId]);
  const category = categories.find((c) => c.id === card.categoryId);

  const update = (changes: Partial<Card>) => {
    setProblems([]);
    onChange({ ...card, ...changes });
  };
  const edit = ({ blocks: details, focus: caret }: DetailsEdit) => {
    update({ details });
    setFocus({ ...caret, seq: ++seq.current });
  };
  const setDetails = (details: DetailBlock[]) => {
    update({ details });
  };

  const toggle = () => {
    const id = currentLine ?? blocks.at(-1)?.id;
    if (id !== undefined) edit(toggleChecklist(blocks, id));
  };

  const file = async () => {
    setFiling(true);
    try {
      const missing = await onFile();
      setProblems(missing ?? []);
      if (missing === null || missing.some((p) => p.code === 'titleRequired')) {
        title.current?.focus();
      }
    } finally {
      setFiling(false);
    }
  };

  return (
    <div className={styles.editor}>
      <div className={styles.cardArea}>
        <IndexCard
          categoryId={card.categoryId}
          categoryLabel={category?.name ?? ''}
          title={card.title}
          headingLevel={2}
          scrollNotes
          titleField={
            <textarea
              ref={(element) => {
                title.current = element;
                autosize(element);
              }}
              className={styles.title}
              rows={1}
              value={card.title}
              placeholder="Title"
              aria-label="Title"
              aria-required="true"
              aria-invalid={problems.some((p) => p.code === 'titleRequired') || undefined}
              enterKeyHint="next"
              onChange={(event) => {
                autosize(event.target);
                update({ title: event.target.value.replace(/\n/g, ' ') });
              }}
              onKeyDown={(event) => {
                // Enter moves on to the details (a title is one line).
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                  event.preventDefault();
                  const first = blocks[0];
                  if (first)
                    setFocus({ id: first.id, caret: first.text.length, seq: ++seq.current });
                }
              }}
            />
          }
        >
          <DetailsEditor
            blocks={blocks}
            newId={newId}
            focus={focus}
            onEdit={edit}
            onChecked={setDetails}
            onCurrentLine={setCurrentLine}
          />
        </IndexCard>
        {problems.length > 0 && (
          <ul className={styles.problems} role="alert">
            {problems.map((p) => (
              <li key={p.code}>{FILE_PROBLEM_TEXT[p.code]}</li>
            ))}
          </ul>
        )}
      </div>

      <div
        className={styles.bar}
        style={{ '--keyboard-inset': `${String(keyboard)}px` } as CSSProperties}
      >
        <Button
          variant="primary"
          className={styles.file}
          onClick={() => void file()}
          disabled={filing}
        >
          File
        </Button>
        <Button
          className={styles.checklist}
          icon={<ChecklistIcon />}
          aria-pressed={blocks.find((b) => b.id === currentLine)?.type === 'checklist'}
          // Keep the caret (and the phone keyboard) in the details line.
          onPointerDown={(event) => {
            event.preventDefault();
          }}
          onClick={toggle}
        >
          Checklist
        </Button>
      </div>

      <TypePicker
        categories={categories}
        value={card.categoryId}
        onChange={(categoryId: CategoryId) => {
          update({ categoryId });
        }}
      />
    </div>
  );
}
