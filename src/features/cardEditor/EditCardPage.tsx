import { CardAreaChoice } from './CardAreaChoice';
import { useEffect, useId, useState } from 'react';
import { cardIdFromHash, goBack, hrefFor, hrefForCard, opensAsProject } from '@app/router';
import {
  subtaskId,
  subtaskPlace,
  type RoutineChoice,
  type RoutineFileResult,
  type SubtaskTarget,
  projectDraft,
} from '@domain/advance';
import { kindOf, type Card, type ChecklistItem, type TabId } from '@domain/model';
import { useAppStore } from '@state/index';
import { useZoneName } from '@features/zones/useZoneName';
import { PauseIcon } from '@ui/icons/icons';
import { Page } from '@ui/Page/Page';
import { EditableMetricsStrip } from '@features/metrics/CardMetricsStrip';
import { MetricsPanel } from '@features/metrics/MetricsPanel';
import { CardEditor } from './CardEditor';
import { FollowUpChain } from './FollowUpChain';
import { pausedLabel } from '@features/today/pausedLabel';
import { subtaskScheduledMessage } from '@features/today/subtaskMessages';
import { SubtaskLineEnd } from './SubtaskLineEnd';
import { SubtaskMenu } from './SubtaskMenu';
import styles from './CardEditor.module.css';

/**
 * Editing a finished card (the pencil, WL 7.8). Save keeps the card where it is unless its
 * date, tab, type or schedule changed. Dropping it on a tab moves it there. Delete removes
 * it, with Undo. Tapping the metrics strip opens the card's metrics settings (D-096), which
 * Save keeps too (D-098).
 */
export default function EditCardPage() {
  const [id] = useState(() => cardIdFromHash(window.location.hash));
  const stored = useAppStore((s) => s.cards.find((c) => c.id === id));
  const cards = useAppStore((s) => s.cards);
  const saveEdits = useAppStore((s) => s.saveEdits);
  const scheduleSubtask = useAppStore((s) => s.scheduleSubtask);
  const undoScheduleSubtask = useAppStore((s) => s.undoScheduleSubtask);
  const routines = useAppStore((s) => s.routines);
  const zone = useZoneName(stored?.zoneId ?? null);
  const deleteCard = useAppStore((s) => s.deleteCard);
  const restoreCard = useAppStore((s) => s.restoreCard);
  const showToast = useAppStore((s) => s.showToast);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const categories = useAppStore((s) => s.categories);
  const settings = useAppStore((s) => s.settings);
  const today = useAppStore((s) => s.today);
  const newId = useAppStore((s) => s.newId);
  const resumeCard = useAppStore((s) => s.resumeCard);
  const undoMoveInBox = useAppStore((s) => s.undoMoveInBox);
  // Opened from the "hard to start" question as a project (D-170): unsaved until Save.
  const [card, setCard] = useState<Card | undefined>(() =>
    stored && opensAsProject(window.location.hash) ? projectDraft(stored, { newId }) : stored,
  );
  const [metricsOpen, setMetricsOpen] = useState(false);
  /** The subtask line whose folder menu is open (6.3b). */
  const [scheduling, setScheduling] = useState<ChecklistItem | null>(null);
  const metricsPanelId = useId();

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

  const saved = (
    result: RoutineFileResult,
    message = `Saved “${result.ok ? result.card.title : ''}”`,
  ) => {
    if (!result.ok) return result.problems;
    showToast({ message });
    goBack();
    return null;
  };

  /** Moves the card into a routine, or out of its routine, and saves its edits (part 5.1). */
  const saveInRoutine = async (choice: RoutineChoice) => {
    const result = await saveEdits(card, choice);
    if (!result.ok) return result.problems;
    const { routine, left } = result.move;
    const was = routines.find((r) => r.id === stored.routineId);
    return saved(
      result,
      routine
        ? `Added to “${routine.name}”`
        : `Taken out of “${(left ?? was)?.name ?? 'the routine'}”`,
    );
  };

  /**
   * Opens a subtask's card (D-117). The project is saved first, so its edits are kept and
   * a line just typed gets its card; Back comes here again.
   */
  const openSubtask = async (item: ChecklistItem) => {
    const result = await saveEdits(card);
    if (!result.ok) {
      showToast({ message: 'Give the project a title first.' });
      return;
    }
    window.location.assign(hrefForCard(subtaskId(item)));
  };

  /**
   * Schedules a subtask (6.3b, D-121). Like Open, the project is saved first, so its edits
   * are kept and a line just typed gets its card; the editor stays open.
   */
  const scheduleLine = async (item: ChecklistItem, target: SubtaskTarget) => {
    setScheduling(null);
    const result = await saveEdits(card);
    if (!result.ok) {
      showToast({ message: 'Give the project a title first.' });
      return;
    }
    const change = await scheduleSubtask(subtaskId(item), target);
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

  const kind = kindOf(card.categoryId, categories);
  const subtaskLineEnd =
    kind === 'project'
      ? (item: ChecklistItem) => {
          if (item.text.trim() === '') return null;
          return (
            <SubtaskLineEnd
              lineId={item.id}
              text={item.text}
              place={placeOf(item)}
              onSchedule={
                item.checked
                  ? undefined
                  : () => {
                      dismissToast();
                      setScheduling(item);
                    }
              }
              onOpen={() => void openSubtask(item)}
            />
          );
        }
      : undefined;
  const project =
    stored.projectId === null ? undefined : cards.find((c) => c.id === stored.projectId);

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

  const paused = pausedLabel(stored, today);
  /** Where the card is, from a saved version: what Resume (and its Undo) change. */
  const placeFrom = (from: Card) => {
    setCard(
      (c) =>
        c && {
          ...c,
          pauses: from.pauses,
          dueDate: from.dueDate,
          tabId: from.tabId,
          status: from.status,
          doneAt: from.doneAt,
        },
    );
  };
  const resume = async () => {
    const change = await resumeCard(stored.id);
    if (!change) return;
    placeFrom(change.after);
    showToast({
      message: `“${stored.title}” is back on its schedule`,
      actionLabel: 'Undo',
      onAction: () =>
        void undoMoveInBox(change).then(() => {
          placeFrom(change.before);
        }),
    });
  };

  return (
    <Page title="Edit card">
      {paused && (
        <p className={styles.pausedNote}>
          <PauseIcon size="1.1em" />
          <span>{paused.short === '' ? 'Paused' : `Paused ${paused.short}`}</span>
          <button type="button" className={styles.resume} onClick={() => void resume()}>
            Resume now
          </button>
        </p>
      )}
      {project && (
        <p className={styles.partOf}>
          Part of <a href={hrefForCard(project.id)}>{project.title}</a>
        </p>
      )}
      <FollowUpChain card={card} />
      <CardEditor
        mode="edit"
        card={card}
        categories={categories}
        zone={zone}
        newId={newId}
        today={today}
        settings={settings}
        onChange={setCard}
        onFile={async () => saved(await saveEdits(card))}
        onFileIn={async (tabId: TabId, changes?: Partial<Card>) =>
          saved(await saveEdits({ ...card, ...changes, tabId, dueDate: null }))
        }
        routines={routines}
        onFileInRoutine={saveInRoutine}
        onDelete={() => void remove()}
        lineEnd={subtaskLineEnd}
        areaChoice={<CardAreaChoice card={card} stored={stored} onChange={setCard} />}
        onDropLine={(lineId, tabId) => {
          const item = lineById(lineId);
          if (item) void scheduleLine(item, { tabId });
        }}
        metrics={
          <EditableMetricsStrip
            card={card}
            expanded={metricsOpen}
            controls={metricsPanelId}
            onToggle={() => {
              setMetricsOpen((open) => !open);
            }}
          />
        }
        metricsPanel={
          metricsOpen && (
            <MetricsPanel
              id={metricsPanelId}
              card={card}
              kind={kindOf(card.categoryId, categories) ?? 'oneTime'}
              global={settings.metrics}
              today={today}
              savedResetOn={stored.metricsResetOn}
              onChange={(patch) => {
                setCard({ ...card, ...patch });
              }}
            />
          )
        }
      />
      <SubtaskMenu
        line={scheduling}
        card={(scheduling && cards.find((c) => c.id === subtaskId(scheduling))) ?? card}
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
