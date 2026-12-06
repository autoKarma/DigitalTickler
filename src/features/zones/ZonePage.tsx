import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  hrefFor,
  hrefForCard,
  hrefForZone,
  hrefForZoneReview,
  NEW_ZONE,
  useHash,
  zoneIdFromHash,
} from '@app/router';
import {
  isFilled,
  ZONE_FREQUENCIES,
  type Zone,
  type ZoneFrequency,
  type ZoneTask,
} from '@domain/model';
import { editZoneTask, renameZone, setZoneColor, tasksWithoutCards } from '@domain/zones';
import { useAppStore } from '@state/index';
import { Button } from '@ui/Button/Button';
import { CardColorPicker } from '@ui/CardColorPicker/CardColorPicker';
import { cardColorPresets } from '@ui/tokens/palette';
import { Page } from '@ui/Page/Page';
import styles from './Zones.module.css';

const FREQUENCY: Record<ZoneFrequency, { short: string; name: string }> = {
  daily: { short: 'D', name: 'Daily' },
  weekly: { short: 'W', name: 'Weekly' },
  monthly: { short: 'M', name: 'Monthly' },
};

const BACK = { href: hrefFor('zones'), label: 'Zones' };

/**
 * A zone's page (part 8.2, D-163; WL 7.11.2–4): its name, its own color and its tasks,
 * one line each (task, how often, card). Every change is saved as it is made.
 */
export default function ZonePage() {
  const hash = useHash();
  const routeId = zoneIdFromHash(hash);
  const isNew = routeId === NEW_ZONE;
  /** A new zone, once its name made it real. */
  const [createdId, setCreatedId] = useState<string | null>(null);
  const zoneId = isNew ? createdId : routeId;
  const zone = useAppStore((s) => s.zones.find((z) => z.id === zoneId));

  if (!isNew && !zone) {
    return (
      <Page title="Zone not found" back={BACK}>
        <p>This zone was deleted.</p>
      </Page>
    );
  }
  return <ZoneEditor zone={zone ?? null} onCreated={setCreatedId} />;
}

function ZoneEditor({ zone, onCreated }: { zone: Zone | null; onCreated: (id: string) => void }) {
  const createZone = useAppStore((s) => s.createZone);
  const updateZone = useAppStore((s) => s.updateZone);
  const deleteZone = useAppStore((s) => s.deleteZone);
  const undoDeleteZone = useAppStore((s) => s.undoDeleteZone);
  const showToast = useAppStore((s) => s.showToast);
  const [name, setName] = useState(zone?.name ?? '');
  const creating = useRef(false);
  const nameField = useRef<HTMLInputElement>(null);

  // A new zone opens ready to type its name.
  useEffect(() => {
    if (zone === null) nameField.current?.focus();
    // Only when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rename = (value: string) => {
    setName(value);
    if (!isFilled(value)) return;
    if (zone) {
      void updateZone(zone.id, (z, ctx) => renameZone(z, value, ctx));
    } else if (!creating.current) {
      creating.current = true;
      const { zone: created } = createZone(value.trim());
      // The address becomes the zone's own, without opening the page again.
      window.history.replaceState(null, '', hrefForZone(created.id));
      onCreated(created.id);
    }
  };

  const remove = async () => {
    if (!zone) return;
    const deletion = await deleteZone(zone.id);
    window.location.hash = hrefFor('zones');
    if (deletion) {
      showToast({
        message: `Deleted “${zone.name.trim()}”`,
        actionLabel: 'Undo',
        onAction: () => void undoDeleteZone(deletion),
      });
    }
  };

  return (
    <Page title={zone === null ? 'New zone' : 'Zone'} back={BACK}>
      <div className={styles.editor}>
        <label className={styles.nameField}>
          <span className={styles.label}>Name</span>
          <input
            ref={nameField}
            className={styles.nameInput}
            value={name}
            placeholder="Kitchen, the car, a club…"
            enterKeyHint="next"
            onChange={(event) => {
              rename(event.target.value);
            }}
            onBlur={() => {
              // A zone always keeps a name: an emptied field goes back to the last one.
              if (!isFilled(name) && zone) setName(zone.name);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                document.querySelector<HTMLInputElement>('[data-task-input]')?.focus();
              }
            }}
          />
        </label>
        {zone && (
          <ZoneColor
            color={zone.color}
            onChange={(color) => void updateZone(zone.id, (z, ctx) => setZoneColor(z, color, ctx))}
          />
        )}
        <TaskTable zone={zone} />
        {zone && <CreateCards zone={zone} />}
        {zone && (
          <div className={styles.footer}>
            <Button variant="quiet" onClick={() => void remove()}>
              Delete zone
            </Button>
          </div>
        )}
      </div>
    </Page>
  );
}

/**
 * "Create cards" (part 8.3, D-164; WL 7.11.4.4): opens the review of new cards for the tasks
 * without one. Nothing is made until File there.
 */
function CreateCards({ zone }: { zone: Zone }) {
  const cards = useAppStore((s) => s.cards);
  const count = useMemo(
    () => tasksWithoutCards(zone, new Set(cards.map((c) => c.id))).length,
    [zone, cards],
  );
  return (
    <div className={styles.create}>
      <Button
        variant="primary"
        disabled={count === 0}
        onClick={() => {
          window.location.hash = hrefForZoneReview(zone.id);
        }}
      >
        {count === 1
          ? 'Create 1 card'
          : count === 0
            ? 'Create cards'
            : `Create ${String(count)} cards`}
      </Button>
      <p className={styles.createHint}>
        {count === 0
          ? zone.tasks.some((t) => isFilled(t.title))
            ? 'Every task has a card.'
            : 'Add tasks, then make a card for each.'
          : 'You’ll see where each card goes before it’s filed.'}
      </p>
    </div>
  );
}

function ZoneColor({
  color,
  onChange,
}: {
  color: string | null;
  onChange: (color: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const name =
    color === null
      ? 'No color'
      : (cardColorPresets.find((p) => p.color === color)?.name ?? 'Custom');
  return (
    <div className={styles.color}>
      <button
        type="button"
        className={styles.colorToggle}
        aria-label={`Color: ${name}`}
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span
          className={styles.dot}
          style={color === null ? undefined : { background: color }}
          aria-hidden="true"
        />
        <span aria-hidden="true">
          Color: <span className={styles.colorName}>{name}</span>
        </span>
        <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div id={panel}>
          <CardColorPicker
            legend="Zone color"
            hideLegend
            value={color}
            defaultLabel="No color"
            onChange={onChange}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Task · How often · Card (WL 7.11.4), one line per task, with an empty line at the end:
 * typing in it makes a new task (D-163).
 */
function TaskTable({ zone }: { zone: Zone | null }) {
  const addTaskToZone = useAppStore((s) => s.addTaskToZone);
  /** A typed line that just became a task: typing carries on in it. */
  const focusTask = useRef<string | null>(null);
  const list = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const id = focusTask.current;
    if (id === null) return;
    const input = list.current?.querySelector<HTMLInputElement>(`[data-task-input="${id}"]`);
    if (!input) return;
    focusTask.current = null;
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  });

  /** Enter: on to the next line (the empty one after the last task). */
  const next = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    const inputs = Array.from(
      list.current?.querySelectorAll<HTMLInputElement>('[data-task-input]') ?? [],
    );
    inputs[inputs.indexOf(event.currentTarget) + 1]?.focus();
  };

  return (
    <div ref={list} className={styles.table} role="group" aria-label="Tasks">
      <div className={styles.head} aria-hidden="true">
        <span>Task</span>
        <span className={styles.headFrequency}>How often</span>
        <span className={styles.headCard}>Card</span>
      </div>
      {zone?.tasks.map((task, i) => (
        <TaskRow key={task.id} zone={zone} task={task} position={i + 1} onEnter={next} />
      ))}
      <div className={styles.row}>
        <input
          className={styles.taskInput}
          data-task-input="new"
          value=""
          disabled={zone === null}
          placeholder={zone === null ? 'Name the zone first' : 'Add a task'}
          aria-label="New task"
          enterKeyHint="next"
          onChange={(event) => {
            const value = event.target.value;
            if (!zone || value === '') return;
            const added = addTaskToZone(zone.id, value);
            if (added) focusTask.current = added.id;
          }}
        />
      </div>
    </div>
  );
}

function TaskRow({
  zone,
  task,
  position,
  onEnter,
}: {
  zone: Zone;
  task: ZoneTask;
  position: number;
  onEnter: (event: KeyboardEvent<HTMLInputElement>) => void;
}) {
  const updateZone = useAppStore((s) => s.updateZone);
  const followZoneTask = useAppStore((s) => s.followZoneTask);
  const removeTaskFromZone = useAppStore((s) => s.removeTaskFromZone);
  const undoRemoveZoneTask = useAppStore((s) => s.undoRemoveZoneTask);
  const showToast = useAppStore((s) => s.showToast);
  const card = useAppStore((s) =>
    task.cardId === null ? undefined : s.cards.find((c) => c.id === task.cardId),
  );
  const title = task.title.trim();
  const named = title === '' ? `task ${String(position)}` : `“${title}”`;

  const remove = async () => {
    const removal = await removeTaskFromZone(zone.id, task.id);
    // A blank line with no card loses nothing: no need to offer Undo.
    if (!removal || (title === '' && !card)) return;
    showToast({
      message: title === '' ? 'Removed a task' : `Removed “${title}”`,
      actionLabel: 'Undo',
      onAction: () => void undoRemoveZoneTask(removal),
    });
  };

  return (
    <div className={styles.row}>
      <input
        className={styles.taskInput}
        data-task-input={task.id}
        value={task.title}
        aria-label={`Task ${String(position)}`}
        enterKeyHint="next"
        onChange={(event) => {
          const value = event.target.value;
          void updateZone(zone.id, (z, ctx) => editZoneTask(z, task.id, { title: value }, ctx));
        }}
        onBlur={() => {
          if (title === '') void remove();
          else void followZoneTask(zone.id, task.id);
        }}
        onKeyDown={onEnter}
      />
      <div className={styles.frequency} role="radiogroup" aria-label={`How often: ${named}`}>
        {ZONE_FREQUENCIES.map((frequency) => (
          <button
            key={frequency}
            type="button"
            role="radio"
            aria-checked={task.frequency === frequency}
            aria-label={FREQUENCY[frequency].name}
            title={FREQUENCY[frequency].name}
            className={styles.frequencyButton}
            onClick={() =>
              void updateZone(zone.id, (z, ctx) => editZoneTask(z, task.id, { frequency }, ctx))
            }
          >
            {FREQUENCY[frequency].short}
          </button>
        ))}
      </div>
      {card ? (
        <a
          className={styles.cardMark}
          href={hrefForCard(card.id)}
          aria-label={`Open the card ${named}`}
        >
          ✓
        </a>
      ) : (
        <span className={styles.cardMark} role="img" aria-label="No card yet">
          –
        </span>
      )}
      <button
        type="button"
        className={styles.removeTask}
        aria-label={`Remove ${named}`}
        title="Remove"
        onClick={() => void remove()}
      >
        ×
      </button>
    </div>
  );
}
