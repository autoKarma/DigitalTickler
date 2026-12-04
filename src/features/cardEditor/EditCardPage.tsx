import { useEffect, useState } from 'react';
import { cardIdFromHash, goBack, hrefFor } from '@app/router';
import type { FileNewResult } from '@domain/advance';
import type { Card, TabId } from '@domain/model';
import { useAppStore } from '@state/index';
import { Page } from '@ui/Page/Page';
import { CardMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { CardEditor } from './CardEditor';
import styles from './CardEditor.module.css';

/**
 * Editing a finished card (the pencil, WL 7.8). Save keeps the card where it is unless its
 * date, tab, type or schedule changed. Dropping it on a tab moves it there. Delete removes
 * it, with Undo.
 */
export default function EditCardPage() {
  const [id] = useState(() => cardIdFromHash(window.location.hash));
  const stored = useAppStore((s) => s.cards.find((c) => c.id === id));
  const saveEdits = useAppStore((s) => s.saveEdits);
  const deleteCard = useAppStore((s) => s.deleteCard);
  const restoreCard = useAppStore((s) => s.restoreCard);
  const showToast = useAppStore((s) => s.showToast);
  const categories = useAppStore((s) => s.categories);
  const settings = useAppStore((s) => s.settings);
  const today = useAppStore((s) => s.today);
  const newId = useAppStore((s) => s.newId);
  const [card, setCard] = useState<Card | undefined>(stored);

  // A card still being written belongs on the New card screen.
  const isDraft = stored?.status === 'draft';
  useEffect(() => {
    if (isDraft) window.location.replace(hrefFor('new'));
  }, [isDraft]);

  if (!card || !stored) {
    return (
      <Page title="Edit card">
        <p className={styles.missing}>
          This card isn’t in your box any more. <a href={hrefFor('today')}>Back to Today</a>
        </p>
      </Page>
    );
  }

  const saved = (result: FileNewResult) => {
    if (!result.ok) return result.problems;
    showToast({ message: `Saved “${result.card.title}”` });
    goBack();
    return null;
  };

  const remove = async () => {
    const deleted = await deleteCard(card.id);
    if (!deleted) return;
    showToast({
      message: `Deleted “${deleted.card.title}”`,
      actionLabel: 'Undo',
      onAction: () => void restoreCard(deleted),
    });
    goBack();
  };

  return (
    <Page title="Edit card">
      <CardEditor
        mode="edit"
        card={card}
        categories={categories}
        newId={newId}
        today={today}
        settings={settings}
        onChange={setCard}
        onFile={async () => saved(await saveEdits(card))}
        onFileIn={async (tabId: TabId) => saved(await saveEdits({ ...card, tabId, dueDate: null }))}
        onDelete={() => void remove()}
        metrics={<CardMetricsStrip card={card} />}
      />
    </Page>
  );
}
