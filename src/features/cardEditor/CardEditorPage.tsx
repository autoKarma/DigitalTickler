import { CardAreaChoice } from './CardAreaChoice';
import { useCallback, useEffect, useRef, useState } from 'react';
import { hrefForCard } from '@app/router';
import { kindOf, type Card, type ChecklistItem, type TabId } from '@domain/model';
import {
  subtaskId,
  subtaskPlace,
  type FileNewResult,
  type RoutineChoice,
  type RoutineFileResult,
  type SubtaskTarget,
} from '@domain/advance';
import { subtaskScheduledMessage } from '@features/today/subtaskMessages';
import { latestDraft, useAppStore } from '@state/index';
import { Page } from '@ui/Page/Page';
import { CardEditor } from './CardEditor';
import { FollowUpChain } from './FollowUpChain';
import { SubtaskLineEnd } from './SubtaskLineEnd';
import { SubtaskMenu } from './SubtaskMenu';

const SAVE_DELAY_MS = 400;

const named = (card: Card) => (card.title.trim() === '' ? 'the card' : `“${card.title.trim()}”`);

/**
 * New card (WL 7.3). Opens on a follow-up made from the Today toast (D-193), or else picks
 * up the unfinished draft if there is one. A follow-up is saved only once it is changed, so
 * leaving it untouched throws it away. The draft is saved as
 * the user types; after File (or a drop on a tab), a new blank card of the same type is
 * ready (WL 7.9). Discard throws the card away, with Undo.
 */
export default function CardEditorPage() {
  const newDraft = useAppStore((s) => s.newDraft);
  const saveDraft = useAppStore((s) => s.saveDraft);
  const fileDraft = useAppStore((s) => s.fileDraft);
  const fileDraftIn = useAppStore((s) => s.fileDraftIn);
  const fileDraftInRoutine = useAppStore((s) => s.fileDraftInRoutine);
  const routines = useAppStore((s) => s.routines);
  const deleteCard = useAppStore((s) => s.deleteCard);
  const restoreCard = useAppStore((s) => s.restoreCard);
  const showToast = useAppStore((s) => s.showToast);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const categories = useAppStore((s) => s.categories);
  const settings = useAppStore((s) => s.settings);
  const today = useAppStore((s) => s.today);
  const cards = useAppStore((s) => s.cards);
  const newId = useAppStore((s) => s.newId);
  const scheduleWhileWriting = useAppStore((s) => s.scheduleWhileWriting);
  const undoScheduleSubtask = useAppStore((s) => s.undoScheduleSubtask);
  /** The subtask line whose folder menu is open (6.3b). */
  const [scheduling, setScheduling] = useState<ChecklistItem | null>(null);
  const followUpDraft = useAppStore((s) => s.followUpDraft);
  const clearFollowUpDraft = useAppStore((s) => s.clearFollowUpDraft);
  const [card, setCard] = useState<Card>(() => followUpDraft ?? latestDraft(cards) ?? newDraft());
  // The editor has taken the follow-up; coming back later opens the usual draft.
  useEffect(() => {
    clearFollowUpDraft();
  }, [clearFollowUpDraft]);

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

  const filed = (result: FileNewResult | RoutineFileResult) => {
    if (!result.ok) return result.problems;
    const { id } = result.card;
    const routine = 'move' in result ? result.move.routine : null;
    showToast({
      message: routine ? `Added to “${routine.name}”` : `Filed ${named(result.card)}`,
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

  const fileIn = async (tabId: TabId, changes?: Partial<Card>) => {
    cancelSave();
    return filed(await fileDraftIn({ ...card, ...changes }, tabId));
  };

  const fileInRoutine = async (choice: RoutineChoice) => {
    // The rail only offers routines to join on a new card; taking out is for the pencil.
    if (choice === null) return null;
    cancelSave();
    return filed(await fileDraftInRoutine(card, choice));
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

  /**
   * Schedules a subtask of the project being written (6.3b, D-121). The first time, the
   * project is filed behind the scenes (in Someday, unless it has a tab or a date), so its
   * subtask cards are real. The editor stays on it: File then puts it in its place, and
   * Discard throws it away with all its subtasks.
   */
  const scheduleLine = async (item: ChecklistItem, target: SubtaskTarget) => {
    setScheduling(null);
    cancelSave();
    // A save already on its way must land first, or it could undo the filing.
    await saving.current.catch(() => undefined);
    const result = await scheduleWhileWriting(card, item.id, target);
    if (!result.ok) {
      showToast({ message: 'Give the project a title first.' });
      return;
    }
    // Filed behind the scenes: the editor keeps the user's own tab and date (Someday shows
    // as where File will put it, as before); saves keep the project in Someday.
    const { status, filedOn } = result.project;
    setCard((current) => ({ ...current, status, filedOn }));
    const { change } = result;
    if (!change) return;
    showToast({
      message: subtaskScheduledMessage(item.text.trim(), target, today, settings),
      actionLabel: 'Undo',
      onAction: () => void undoScheduleSubtask(change),
    });
  };

  const lineById = (id: string) =>
    card.details.find((b): b is ChecklistItem => b.type === 'checklist' && b.id === id);
  const placeOf = (item: ChecklistItem) => {
    const subtask = cards.find((c) => c.id === subtaskId(item));
    return subtask ? subtaskPlace(subtask, today, settings) : null;
  };
  // No Open buttons here: the project isn't filed yet as far as the user is concerned, and
  // coming back would start a new card.
  const subtaskLineEnd =
    kindOf(card.categoryId, categories) === 'project'
      ? (item: ChecklistItem) =>
          item.text.trim() === '' || item.checked ? null : (
            <SubtaskLineEnd
              lineId={item.id}
              text={item.text}
              place={placeOf(item)}
              onSchedule={() => {
                dismissToast();
                setScheduling(item);
              }}
            />
          )
      : undefined;

  return (
    <Page title="New card">
      <FollowUpChain card={card} />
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
        routines={routines}
        onFileInRoutine={fileInRoutine}
        onDelete={() => void discard()}
        lineEnd={subtaskLineEnd}
        areaChoice={<CardAreaChoice card={card} onChange={change} />}
        onDropLine={(lineId, tabId) => {
          const item = lineById(lineId);
          if (item) void scheduleLine(item, { tabId });
        }}
      />
      <SubtaskMenu
        line={scheduling}
        card={card}
        place={scheduling && placeOf(scheduling)}
        today={today}
        settings={settings}
        onSchedule={(item, target) => void scheduleLine(item, target)}
        onClose={() => {
          setScheduling(null);
        }}
      />
    </Page>
  );
}
