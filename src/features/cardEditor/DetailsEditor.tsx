import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import {
  mergeBackward,
  setChecked,
  setText,
  splitBlock,
  type Caret,
  type ChecklistItem,
  type DetailBlock,
  type DetailsEdit,
  type IdGenerator,
} from '@domain/model';
import { autosize } from '@ui/keyboard/autosize';
import styles from './CardEditor.module.css';

export interface FocusRequest extends Caret {
  /** Changes on every request, so asking for the same place twice still moves the caret. */
  seq: number;
}

export interface DetailsEditorProps {
  blocks: readonly DetailBlock[];
  newId: IdGenerator;
  focus: FocusRequest | null;
  onEdit: (edit: DetailsEdit) => void;
  onChecked: (blocks: DetailBlock[]) => void;
  /** The line the caret is in, for the Checklist button. */
  onCurrentLine: (id: string) => void;
  /** Shown at the end of a checklist line, e.g. a project subtask's place and Open (D-117). */
  lineEnd?: ((item: ChecklistItem) => ReactNode) | undefined;
}

/**
 * The details area (WL 7.4.4): lines of free text and checklist items, with no visible
 * lines or boxes. Enter starts a new line (another checklist item after a checklist item);
 * Enter on an empty checklist item, or Backspace at the start of one, goes back to text.
 */
export function DetailsEditor({
  blocks,
  newId,
  focus,
  onEdit,
  onChecked,
  onCurrentLine,
  lineEnd,
}: DetailsEditorProps) {
  const fields = useRef(new Map<string, HTMLTextAreaElement>());
  /** Each line's text when it was last sized. */
  const sized = useRef(new Map<string, string>());

  // Only lines that are new or changed are sized again: each one measured forces a layout
  // of the page, so sizing every line on every keystroke made long checklists slow (13.3).
  useLayoutEffect(() => {
    for (const [id, field] of fields.current) {
      if (sized.current.get(id) === field.value) continue;
      autosize(field);
      sized.current.set(id, field.value);
    }
    for (const id of sized.current.keys()) if (!fields.current.has(id)) sized.current.delete(id);
  }, [blocks]);

  useLayoutEffect(() => {
    if (!focus) return;
    const field = fields.current.get(focus.id);
    if (!field) return;
    field.focus();
    field.setSelectionRange(focus.caret, focus.caret);
  }, [focus]);

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>, block: DetailBlock) => {
    if (event.nativeEvent.isComposing) return;
    const { selectionStart, selectionEnd } = event.currentTarget;
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      onEdit(splitBlock(blocks, block.id, selectionStart, { newId }));
    } else if (event.key === 'Backspace' && selectionStart === 0 && selectionEnd === 0) {
      const edit = mergeBackward(blocks, block.id);
      if (edit.blocks !== blocks) {
        event.preventDefault();
        onEdit(edit);
      }
    }
  };

  const onlyEmptyLine = blocks.length === 1 && blocks[0]?.type === 'text' && blocks[0].text === '';

  return (
    <div className={styles.details}>
      {blocks.map((block) => (
        <div key={block.id} className={styles.line} data-type={block.type}>
          {block.type === 'checklist' && (
            <input
              type="checkbox"
              className={styles.check}
              checked={block.checked}
              aria-label={block.text === '' ? 'Done' : `Done: ${block.text}`}
              onChange={(event) => {
                onChecked(setChecked(blocks, block.id, event.target.checked));
              }}
            />
          )}
          <textarea
            ref={(element) => {
              if (element) fields.current.set(block.id, element);
              else fields.current.delete(block.id);
            }}
            className={styles.lineText}
            rows={1}
            value={block.text}
            aria-label={block.type === 'checklist' ? 'Checklist item' : 'Details'}
            placeholder={onlyEmptyLine ? 'Notes or checklist' : undefined}
            enterKeyHint="enter"
            onFocus={() => {
              onCurrentLine(block.id);
            }}
            onChange={(event) => {
              onEdit(setText(blocks, block.id, event.target.value, event.target.selectionStart));
            }}
            onKeyDown={(event) => {
              onKeyDown(event, block);
            }}
          />
          {block.type === 'checklist' && lineEnd?.(block)}
        </div>
      ))}
    </div>
  );
}
