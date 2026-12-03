import { useCallback, useEffect, useRef, useState } from 'react';
import { hrefForCard } from '@app/router';
import type { Card, TabId } from '@domain/model';
import type { FileNewResult } from '@domain/advance';
import { latestDraft, useAppStore } from '@state/index';
import { Page } from '@ui/Page/Page';
import { CardEditor } from './CardEditor';

const SAVE_DELAY_MS = 400;

const named = (card: Card) => (card.title.trim() === '' ? 'the card' : `“${card.title.trim()}”`);

/**
 * New card (WL 7.3). Picks up the unfinished draft if there is one. The draft is saved as
 * the user types; after File (or a drop on a tab), a new blank card of the same type is
 * ready (WL 7.9). Discard throws the card away, with Undo.
 */
export default function CardEditorPage() {
  const newDraft = useAppStore((s) => s.newDraft);
  const saveDraft = useAppStore((s) => s.saveDraft);
  const fileDraft = useAppStore((s) => s.fileDraft);
  const fileDraftIn = useAppStore((s) => s.fileDraftIn);
  const deleteCard = useAppStore((s) => s.deleteCard);
  const restoreCard = useAppStore((s) => s.restoreCard);
  const showToast = useAppStore((s) => s.showToast);
  const categories = useAppStore((s) => s.categories);
  const settings = useAppStore((s) => s.settings);
  const today = useAppStore((s) => s.today);
  const cards = useAppStore((s) => s.cards);
  const newId = useAppStore((s) => s.newId);
  const [card, setCard] = useState<Card>(() => latestDraft(cards) ?? newDraft());

  // Debounced draft saving; whatever is pending is saved when leaving the screen.
  const pending = useRef<Card | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const saving = useRef<Promise<void>>(Promise.resolve());
  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    const next = pending.current;
    pending.current = null;
    if (next) saving.current = saveDraft(next);
  }, [saveDraft]);
  useEffect(() => flush, [flush]);

  const cancelSave = () => {
    window.clearTimeout(timer.current);
    pending.current = null;
  };

  const change = (next: Card) => {
    setCard(next);
    pending.current = next;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, SAVE_DELAY_MS);
  };

  const filed = (result: FileNewResult) => {
    if (!result.ok) return result.problems;
    const { id } = result.card;
    showToast({
      message: `Filed ${named(result.card)}`,
      actionLabel: 'Edit',
      onAction: () => {
        window.location.hash = hrefForCard(id);
      },
    });
    setCard(newDraft(result.card.categoryId));
    return null;
  };

  const file = async () => {
    cancelSave();
    return filed(await fileDraft(card));
  };

  const fileIn = async (tabId: TabId) => {
    cancelSave();
    return filed(await fileDraftIn(card, tabId));
  };

  const discard = async () => {
    cancelSave();
    const thrown = card;
    setCard(newDraft(card.categoryId));
    // A save already on its way must land first, or it would bring the card back.
    await saving.current.catch(() => undefined);
    const deleted = await deleteCard(thrown.id);
    showToast({
      message: `Discarded ${named(thrown)}`,
      actionLabel: 'Undo',
      onAction: () => {
        void restoreCard(deleted ?? { card: thrown, records: [] }).then(() => {
          setCard(thrown);
        });
      },
    });
  };

  return (
    <Page title="New card">
      <CardEditor
        key={card.id}
        card={card}
        categories={categories}
        newId={newId}
        today={today}
        settings={settings}
        onChange={change}
        onFile={file}
        onFileIn={fileIn}
        onDelete={() => void discard()}
      />
    </Page>
  );
}
