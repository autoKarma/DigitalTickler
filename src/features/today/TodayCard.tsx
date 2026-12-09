import { useEffect, useRef, type ReactNode } from 'react';
import type { Card, CardKind } from '@domain/model';
import { CheckIcon, SkipIcon } from '@ui/icons/icons';
import { IndexCard } from '@ui/IndexCard/IndexCard';
import { cardSwatch, swatchVars } from '@ui/theme/theme';
import { useTheme } from '@ui/theme/useTheme';
import { useZoneName } from '@features/zones/useZoneName';
import { useAppStore } from '@state/index';
import styles from './Today.module.css';
import { PausedTag } from './PausedTag';
import type { PausedLabel } from './pausedLabel';
import type { PulledLabel } from './pulledLabel';

export interface TodayCardProps {
  card: Card;
  kind: CardKind;
  categoryLabel: string;
  /** Left half (WL 8.4). */
  onComplete: () => void;
  /** Right half: skip; ideas and projects are moved instead, with no skip (D-112). */
  onSkip: () => void;
  /** The pencil in the top-right corner. */
  onEdit: () => void;
  /**
   * A second tap on the Skip half (recurring cards: a one-off date, WL 8.7). When set, a
   * single tap waits a moment to see whether a second one follows before it skips.
   */
  onSkipTwice?: (() => void) | undefined;
  /**
   * A small tag on the card: "Due Tue, Dec 1" for an overdue one-time card on Today, "Also
   * on Today" for the same card in catch-up (D-084, D-086).
   */
  tag?: string | undefined;
  /**
   * A project's subtask card: a small tag in the project's color, naming the project, that
   * opens it (D-117).
   */
  project?:
    { title: string; categoryId: string; color?: string | null; onOpen: () => void } | undefined;
  /** More on the card face, under the title: e.g. a project's subtasks (6.2b). */
  body?: ReactNode;
  /** Fill a slot 2 or 3 cards tall (a project with many subtasks, D-119). */
  fill?: boolean;
  /** The metrics strip, for the card's bottom fifth (WL 7.5). */
  metrics?: ReactNode;
  disabled?: boolean;
  /**
   * In an opened folder of the card box (part 6.4) the right half moves any card, never
   * skips it (a repeating card is pulled to an earlier day, part 7.1).
   */
  inBox?: boolean;
  /** Turns the right half off, e.g. a repeating card in the box with no earlier day to go to. */
  noMove?: boolean;
  /**
   * A recurring card pulled to an earlier day (D-102): a small tag by its type, e.g. "From
   * Sat", read out as "Pulled from Saturday".
   */
  pulled?: PulledLabel | undefined;
  /** A paused daily or recurring card in a folder (D-139): a tag with a pause icon. */
  paused?: PausedLabel | undefined;
  /**
   * Done this week or this month, behind its Weekly or Monthly tab (D-175): the card shows
   * a shade darker, with this tag, e.g. "Done this week".
   */
  done?: string | undefined;
}

/**
 * The title of the card a follow-up came from (D-191, D-194), for the faint "↳ from" line;
 * nothing if it isn't a follow-up or the original was deleted.
 */
function useFollowUpOf(id: string | null): string | undefined {
  const title = useAppStore((s) =>
    id === null ? undefined : s.cards.find((c) => c.id === id)?.title.trim(),
  );
  return title === '' ? undefined : title;
}

/** Two taps on the Skip half within this long count as a double tap. */
export const DOUBLE_TAP_MS = 300;

/** Ideas and projects have no metrics, so they can't be skipped, only moved (D-112). */
const movesInstead = (kind: CardKind) => kind === 'idea' || kind === 'project';

/**
 * A card on the Today table: tap the left half to complete it, the right half to skip it
 * (WL 8.4); ideas and projects are moved from the right half instead (D-112). The pencil
 * edits it. Faint corner marks show which half is which; a pressed half is tinted. Holding
 * either half picks the card up, to drag it to a folder (D-083). Double-tapping the Skip
 * half of a recurring card moves just this occurrence to a folder or date (WL 8.7).
 */
export function TodayCard({
  card,
  kind,
  categoryLabel,
  onComplete,
  onSkip,
  onEdit,
  onSkipTwice,
  tag,
  project,
  body,
  fill = false,
  metrics,
  disabled = false,
  inBox = false,
  noMove = false,
  pulled,
  paused,
  done,
}: TodayCardProps) {
  const zone = useZoneName(card.zoneId);
  const from = useFollowUpOf(card.followUpOf);
  const theme = useTheme();
  const noMetrics = movesInstead(kind);
  const moves = inBox || noMetrics;
  const pending = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (pending.current !== null) window.clearTimeout(pending.current);
    },
    [],
  );
  const skipTap = () => {
    if (!onSkipTwice) {
      onSkip();
      return;
    }
    if (pending.current !== null) {
      window.clearTimeout(pending.current);
      pending.current = null;
      onSkipTwice();
      return;
    }
    pending.current = window.setTimeout(() => {
      pending.current = null;
      onSkip();
    }, DOUBLE_TAP_MS);
  };
  /** The tag under the type in the top-left corner, if any. */
  const cornerTag =
    done !== undefined && !project ? (
      <span className={styles.doneTag}>
        <span aria-hidden="true">✓ </span>
        {done}
      </span>
    ) : paused && !project ? (
      <PausedTag label={paused} />
    ) : pulled && !project ? (
      <span className={styles.pulledTag}>
        <span aria-hidden="true">{pulled.short}</span>
        <span className={styles.visuallyHidden}>{pulled.full}</span>
      </span>
    ) : (
      project && (
        <button
          type="button"
          className={styles.projectTag}
          style={swatchVars(cardSwatch(theme, project))}
          aria-label={`Open the project “${project.title}”`}
          disabled={disabled}
          onClick={project.onOpen}
        >
          {project.title}
        </button>
      )
    );
  return (
    <IndexCard
      categoryId={card.categoryId}
      tabId={card.tabId}
      color={card.color}
      done={done !== undefined}
      categoryLabel={categoryLabel}
      zone={zone}
      title={card.title}
      onEdit={onEdit}
      badge={
        <>
          {from !== undefined && (
            <span className={styles.followUpOf}>
              <span aria-hidden="true">↳ from {from}</span>
              <span className={styles.visuallyHidden}>Follows up “{from}”</span>
            </span>
          )}
          {cornerTag}
        </>
      }
      metrics={noMetrics ? undefined : metrics}
      noMetrics={noMetrics}
      fill={fill}
      overlay={
        <>
          <button
            type="button"
            className={styles.half}
            data-half="done"
            data-drag-handle
            data-hints={body ? 'title' : undefined}
            aria-label={`Done: ${card.title}`}
            disabled={disabled}
            onClick={onComplete}
          >
            <CheckIcon size="1.1em" className={styles.hint} />
          </button>
          <button
            type="button"
            className={styles.half}
            data-half={moves ? 'move' : 'skip'}
            data-drag-handle
            data-hints={body ? 'title' : undefined}
            aria-label={`${moves ? 'Move' : 'Skip'}: ${card.title}`}
            disabled={disabled || noMove}
            onClick={moves ? onSkip : skipTap}
          >
            {!noMove && <SkipIcon size="1.1em" className={styles.hint} />}
          </button>
        </>
      }
    >
      {tag !== undefined && <p className={styles.tag}>{tag}</p>}
      {body}
    </IndexCard>
  );
}
