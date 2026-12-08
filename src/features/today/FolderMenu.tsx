import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { useDialogFocus } from '@ui/focus/useDialogFocus';
import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { MENU_ALWAYS, menuFolders, type FileTarget } from '@domain/advance';
import {
  isLocalDate,
  type Card,
  type CardKind,
  type DayPart,
  type DayPartNames,
  type LocalDate,
  type Tab,
} from '@domain/model';
import { addDays } from '@domain/tabs';
import { TabRail } from '@features/cardEditor/TabRail';
import { AreaChoice } from '@ui/AreaChoice/AreaChoice';
import { Button } from '@ui/Button/Button';
import { transitionFor } from '@ui/motion/presets';
import styles from './Today.module.css';

/** Height of one folder in the menu, with the gap under it (see `.rail[data-column]`). */
const FOLDER_HEIGHT = 48;

export interface FolderMenuProps {
  /** The card being moved, or null when the menu is closed. */
  card: Card | null;
  kind: CardKind;
  /** The folders, in order (`menuTabs`). */
  tabs: readonly Tab[];
  /** "drag": the card is being carried to a folder. "tap": opened by tapping the Skip half. */
  mode: 'drag' | 'tap';
  today: LocalDate;
  onFile: (target: FileTarget) => void;
  /** Closes the menu without moving the card. */
  onClose: () => void;
  /** In catch-up: the past day being skipped, e.g. "Fri, Dec 4" (D-087). */
  pastDay?: string | undefined;
  /**
   * Scheduling one of a project's subtasks (6.3a, D-121) rather than moving a card: today
   * is offered too, and a scheduled subtask can go back to its project.
   */
  schedule?: SubtaskSchedule | undefined;
  /**
   * Moving a card from an opened folder in the card box (part 6.4): it is moved, never
   * skipped, and can go to today too.
   */
  fromBox?: boolean;
  /** A heading of its own, e.g. "Do “Kitchen remodel” again in…" (part 6.5). */
  title?: string | undefined;
  /**
   * Pulling a recurring card to an earlier day (part 7.1, D-102): only the day tabs given
   * are offered, with no date to pick.
   */
  pull?: boolean;
  /**
   * Filing from the card editor (part 7.4, D-158): today's folder is offered too, as on
   * the tab rail it replaces.
   */
  offersToday?: boolean;
  /**
   * Opened by a tap on a card that was put in a folder on the zone review (part 8.3): a
   * button to send it back where it was, e.g. "Back to This week".
   */
  back?: { label: string; onBack: () => void } | undefined;
  /** Opened by a tap on the weekly review (part 9.2): an "Edit card" button. */
  onEdit?: (() => void) | undefined;
  /**
   * A Weekly or Monthly card in an opened folder (Daily / Weekly / Monthly, D-175): a "Do
   * it today" button, and no date to pick. Dropping it on Daily does the same.
   */
  doToday?: (() => void) | undefined;
  /**
   * Opened by a tap on a card on today's table, with the time-of-day choices turned on
   * (D-186): Morning · Afternoon · Evening at the top; a tap moves the card to the end of
   * that area.
   */
  area?: AreaMove | undefined;
}

export interface AreaMove {
  names: DayPartNames;
  current: DayPart;
  onMove: (part: DayPart) => void;
}

export interface SubtaskSchedule {
  /** The subtask's line, e.g. "Call plumber". */
  name: string;
  /** It is in a folder or on a date now, so it can be sent back to the project. */
  scheduled: boolean;
  onBack: () => void;
}

function menuHeading(
  card: Card,
  kind: CardKind,
  pastDay: string | undefined,
  schedule: SubtaskSchedule | undefined,
  fromBox: boolean,
): string {
  if (schedule) return `Schedule “${schedule.name}”`;
  if (fromBox || kind === 'idea' || kind === 'project') return `Move “${card.title}” to…`;
  if (kind === 'daily') {
    return pastDay === undefined
      ? `Skip “${card.title}” for today`
      : `Skip “${card.title}” on ${pastDay}`;
  }
  return `Skip “${card.title}” to…`;
}

/**
 * The folders sliding out from the right (D-083): drop a card on one, or tap one, to move
 * it off Today. Shows the next six days, Next week and This month, then as many later
 * folders as fit. Opened by a tap, it also offers a date and "Keep it for today".
 */
export function FolderMenu({
  card,
  kind,
  tabs,
  mode,
  today,
  onFile,
  onClose,
  pastDay,
  schedule,
  fromBox = false,
  title,
  pull = false,
  offersToday = false,
  back,
  onEdit,
  doToday,
  area,
}: FolderMenuProps) {
  const reduced = useReducedMotion() ?? false;
  return (
    <AnimatePresence>
      {card && (
        <>
          {mode === 'tap' && (
            <motion.div
              key="backdrop"
              className={styles.menuBackdrop}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={transitionFor('fast', 'standard', reduced)}
              onClick={onClose}
              aria-hidden="true"
            />
          )}
          <motion.div
            key="menu"
            className={styles.menu}
            data-mode={mode}
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={transitionFor('base', mode === 'drag' ? 'enter' : 'standard', reduced)}
          >
            <MenuBody
              card={card}
              kind={kind}
              tabs={tabs}
              mode={mode}
              today={today}
              onFile={onFile}
              onClose={onClose}
              pastDay={pastDay}
              schedule={schedule}
              fromBox={fromBox}
              title={title}
              pull={pull}
              offersToday={offersToday}
              back={back}
              onEdit={onEdit}
              doToday={doToday}
              area={area}
            />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

function MenuBody({
  card,
  kind,
  tabs,
  mode,
  today,
  onFile,
  onClose,
  pastDay,
  schedule,
  fromBox = false,
  title,
  pull = false,
  offersToday: alsoToday = false,
  back,
  onEdit,
  doToday,
  area,
}: FolderMenuProps & { card: Card }) {
  const headingId = useId();
  const dialog = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(tabs.length);
  const [picking, setPicking] = useState(false);
  const [date, setDate] = useState('');
  // A subtask, or a card from the card box, can go to today; a card moved off Today goes to
  // a later day.
  const offersToday = schedule !== undefined || fromBox || alsoToday;
  const earliest = offersToday ? today : addDays(today, 1);
  const shown = menuFolders(tabs, fits, offersToday ? MENU_ALWAYS + 1 : MENU_ALWAYS);

  // How many folders fit; `menuFolders` keeps the fixed eight, and pins Someday (D-115).
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    const measure = () => {
      const room = element.clientHeight;
      setFits(room > 0 ? Math.floor(room / FOLDER_HEIGHT) : tabs.length);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
    };
  }, [tabs.length, picking]);

  // Tapped open: focus moves in and stays inside until it closes (D-181).
  useDialogFocus(dialog, mode === 'tap');
  useEffect(() => {
    if (mode !== 'tap') return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [mode, onClose]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (isLocalDate(date) && date >= earliest) onFile({ date });
  };

  return (
    <div
      ref={dialog}
      className={styles.menuBody}
      role="dialog"
      aria-modal={mode === 'tap' || undefined}
      aria-labelledby={headingId}
      tabIndex={-1}
    >
      <h2 id={headingId} className={styles.menuTitle}>
        {title ??
          (pull ? `Pull “${card.title}” to…` : menuHeading(card, kind, pastDay, schedule, fromBox))}
      </h2>
      {mode === 'tap' && area && (
        <div className={styles.menuArea}>
          <AreaChoice
            label="Time of day"
            hideLabel
            compact
            names={area.names}
            value={area.current}
            onChange={area.onMove}
          />
        </div>
      )}
      <p className={styles.menuHint}>
        {doToday
          ? mode === 'drag'
            ? 'Drop it on Daily to do it today, or on another folder.'
            : 'Do it today, or tap a folder to move it there.'
          : pull
            ? mode === 'drag'
              ? 'Drop it on an earlier day.'
              : 'Tap an earlier day.'
            : kind === 'daily' && !schedule && !fromBox
              ? pastDay === undefined
                ? 'Drop it on any folder. It’s back tomorrow.'
                : 'Drop it on any folder. It carries on as usual.'
              : mode === 'drag'
                ? 'Drop it on a folder.'
                : 'Tap a folder.'}
      </p>
      <div ref={list} className={styles.menuList}>
        <TabRail
          tabs={shown.folders}
          current={null}
          column
          onFile={(tabId) => {
            onFile({ tabId });
          }}
        />
      </div>
      {shown.pinned && (
        <div className={styles.menuPinned}>
          <TabRail
            tabs={[shown.pinned]}
            current={null}
            column
            onFile={(tabId) => {
              onFile({ tabId });
            }}
          />
        </div>
      )}
      {mode === 'tap' && (
        <div className={styles.menuFooter}>
          {doToday && (
            <Button variant="primary" onClick={doToday}>
              Do it today
            </Button>
          )}
          {pull || doToday ? null : picking ? (
            <form className={styles.dateRow} onSubmit={submit}>
              <label className={styles.dateField}>
                <span>Date</span>
                <input
                  type="date"
                  min={earliest}
                  value={date}
                  onChange={(event) => {
                    setDate(event.target.value);
                  }}
                />
              </label>
              <Button
                type="submit"
                variant="primary"
                disabled={!isLocalDate(date) || date < earliest}
              >
                File
              </Button>
            </form>
          ) : (
            <Button
              variant="secondary"
              onClick={() => {
                setPicking(true);
              }}
            >
              Pick a date…
            </Button>
          )}
          {back && (
            <Button variant="secondary" onClick={back.onBack}>
              {back.label}
            </Button>
          )}
          {onEdit && (
            <Button variant="secondary" onClick={onEdit}>
              Edit card
            </Button>
          )}
          {schedule?.scheduled && (
            <Button variant="secondary" onClick={schedule.onBack}>
              Back to the project
            </Button>
          )}
          <Button variant="quiet" onClick={onClose}>
            {offersToday ? 'Cancel' : 'Keep it for today'}
          </Button>
        </div>
      )}
    </div>
  );
}
