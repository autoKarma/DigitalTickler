import { useEffect, useId, useRef, type ReactNode } from 'react';
import styles from './Sheet.module.css';

export interface SheetProps {
  title: string;
  /** A line under the title. */
  text?: ReactNode;
  /** Escape or a tap on the backdrop. */
  onClose: () => void;
  children?: ReactNode;
}

/**
 * A modal dialog over a dimmed screen (part 7.2b): a title, an optional line of text, then
 * its content. Takes focus when it opens and gives it back when it closes; Escape or a tap
 * outside closes it.
 */
export function Sheet({ title, text, onClose, children }: SheetProps) {
  const headingId = useId();
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.current?.focus();
    return () => {
      before?.focus();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div className={styles.center}>
        <div
          ref={dialog}
          className={styles.dialog}
          role="dialog"
          aria-modal="true"
          aria-labelledby={headingId}
          tabIndex={-1}
        >
          <h2 id={headingId} className={styles.title}>
            {title}
          </h2>
          {text !== undefined && <p className={styles.text}>{text}</p>}
          {children}
        </div>
      </div>
    </>
  );
}
