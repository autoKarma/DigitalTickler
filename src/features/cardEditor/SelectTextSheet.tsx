import { useRef } from 'react';
import { Button } from '@ui/Button/Button';
import { Sheet } from '@ui/Sheet/Sheet';
import styles from './CardEditor.module.css';

export interface SelectTextSheetProps {
  /** The card's whole text (`wholeText`). */
  text: string;
  onClose: () => void;
}

/**
 * The card's whole text as one block (quick fix, D-178): each line of the details is its own
 * field in the editor, so a selection there stops at one line. Here it can be selected
 * freely by hand, or all at once, to copy it.
 */
export function SelectTextSheet({ text, onClose }: SelectTextSheetProps) {
  const block = useRef<HTMLDivElement>(null);

  const selectAll = () => {
    const element = block.current;
    const selection = window.getSelection();
    if (!element || !selection) return;
    selection.selectAllChildren(element);
  };

  return (
    <Sheet
      title="Select text"
      text="Hold to select, or select it all, then copy."
      onClose={onClose}
    >
      <div ref={block} className={styles.wholeText} aria-label="Card text" role="document">
        {text}
      </div>
      <div className={styles.sheetActions}>
        <Button onClick={selectAll}>Select all</Button>
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Sheet>
  );
}
