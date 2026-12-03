import { useCallback, useEffect, useRef, useState } from 'react';
import type { Card } from '@domain/model';
import { latestDraft, useAppStore } from '@state/index';
import { Page } from '@ui/Page/Page';
import { Toast } from '@ui/Toast/Toast';
import { CardEditor } from './CardEditor';
import styles from './CardEditor.module.css';

const SAVE_DELAY_MS = 400;

/**
 * New card (WL 7.3). Picks up the unfinished draft if there is one. The draft is saved as
 * the user types; after File, a new blank card of the same type is ready (WL 7.9).
 */
export default function CardEditorPage() {
  const newDraft = useAppStore((s) => s.newDraft);
  const saveDraft = useAppStore((s) => s.saveDraft);
  const fileDraft = useAppStore((s) => s.fileDraft);
  const categories = useAppStore((s) => s.categories);
  const cards = useAppStore((s) => s.cards);
  const newId = useAppStore((s) => s.newId);
  const [card, setCard] = useState<Card>(() => latestDraft(cards) ?? newDraft());
  const [filed, setFiled] = useState<string | null>(null);

  // Debounced draft saving; whatever is pending is saved when leaving the screen.
  const pending = useRef<Card | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const next = pending.current;
    pending.current = null;
    if (next) void saveDraft(next);
  }, [saveDraft]);
  useEffect(() => flush, [flush]);

  const change = (next: Card) => {
    setCard(next);
    pending.current = next;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
  };

  const file = async () => {
    window.clearTimeout(timer.current);
    pending.current = null;
    const result = await fileDraft(card);
    if (!result.ok) return result.problems;
    setFiled(result.card.title);
    setCard(newDraft(result.card.categoryId));
    return null;
  };

  return (
    <Page title="New card">
      <CardEditor
        key={card.id}
        card={card}
        categories={categories}
        newId={newId}
        onChange={change}
        onFile={file}
      />
      {filed !== null && (
        <div className={styles.toast}>
          <Toast
            message={`Filed “${filed}”`}
            onDismiss={() => {
              setFiled(null);
            }}
          />
        </div>
      )}
    </Page>
  );
}
