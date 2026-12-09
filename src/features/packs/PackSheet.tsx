import { useId, useMemo, useState, type ReactNode } from 'react';
import {
  DAY_NAMES,
  MEAL_KINDS,
  MEAL_NAMES,
  addsMealPlan,
  defaultChoices,
  pickedCount,
  zoneTaskKey,
  type MealKind,
  type PackChoices,
  type RoutinePack,
  type StarterPack,
  type WeekPack,
  type ZonesPack,
} from '@domain/packs';
import type { Weekday } from '@domain/model';
import { useAppStore } from '@state/index';
import { Button } from '@ui/Button/Button';
import { Sheet } from '@ui/Sheet/Sheet';
import styles from './Packs.module.css';

const FREQUENCY_WORDS = { daily: 'daily', weekly: 'weekly', monthly: 'monthly' } as const;

/**
 * A starter pack's preview (part 11.5, D-187): everything in it, each with a tick box;
 * Add makes what is ticked, with Undo. The week plan also picks each job's day and,
 * unless skipped, the week's meals.
 */
export function PackSheet({
  pack,
  onClose,
  onAdded,
}: {
  pack: StarterPack;
  onClose: () => void;
  /** After Add, once the pack is saved. */
  onAdded?: (() => void) | undefined;
}) {
  const routines = useAppStore((s) => s.routines);
  const zones = useAppStore((s) => s.zones);
  const routineNames = useMemo(() => routines.map((r) => r.name), [routines]);
  const zoneNames = useMemo(() => zones.map((z) => z.name), [zones]);
  const addStarterPack = useAppStore((s) => s.addStarterPack);
  const undoStarterPack = useAppStore((s) => s.undoStarterPack);
  const showToast = useAppStore((s) => s.showToast);
  const [choices, setChoices] = useState<PackChoices>(() =>
    defaultChoices(pack, { routineNames, zoneNames }),
  );
  const [adding, setAdding] = useState(false);
  const count = pickedCount(pack, choices);

  const toggle = (key: string, on: boolean) => {
    setChoices((c) => {
      const picked = new Set(c.picked);
      if (on) picked.add(key);
      else picked.delete(key);
      return { ...c, picked };
    });
  };
  const add = async () => {
    setAdding(true);
    try {
      const added = await addStarterPack(pack.id, choices);
      if (added) {
        showToast({
          message: `Added “${pack.name}”`,
          actionLabel: 'Undo',
          onAction: () => void undoStarterPack(added),
        });
      }
      onClose();
      onAdded?.();
    } finally {
      setAdding(false);
    }
  };

  const tick = (key: string, label: string, extra?: string) => (
    <label className={styles.item}>
      <input
        type="checkbox"
        checked={choices.picked.has(key)}
        onChange={(event) => {
          toggle(key, event.target.checked);
        }}
      />
      <span>
        {label}
        {extra !== undefined && <span className={styles.extra}> · {extra}</span>}
      </span>
    </label>
  );

  return (
    <Sheet title={pack.name} text={pack.description} onClose={onClose}>
      <div className={styles.body}>
        {pack.kind === 'routine' && (
          <RoutineItems pack={pack} tick={tick} existing={routineNames} />
        )}
        {pack.kind === 'zones' && <ZoneItems pack={pack} tick={tick} existing={zoneNames} />}
        {pack.kind === 'week' && (
          <WeekItems pack={pack} choices={choices} setChoices={setChoices} tick={tick} />
        )}
      </div>
      <div className={styles.footer}>
        <Button variant="primary" disabled={count === 0 || adding} onClick={() => void add()}>
          {count === 0 ? 'Add' : `Add ${String(count)}`}
        </Button>
        <Button variant="quiet" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </Sheet>
  );
}

type Tick = (key: string, label: string, extra?: string) => ReactNode;

const has = (names: readonly string[], name: string) =>
  names.some((n) => n.trim().toLowerCase() === name.toLowerCase());

function RoutineItems({
  pack,
  tick,
  existing,
}: {
  pack: RoutinePack;
  tick: Tick;
  existing: readonly string[];
}) {
  const names = useAppStore((s) => s.settings.dayPartNames);
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>
        Daily cards in a routine, “{pack.routineName}”, in {names[pack.dayPart]}
      </legend>
      {has(existing, pack.routineName) && (
        <p className={styles.note}>You already have a routine called “{pack.routineName}”.</p>
      )}
      {pack.items.map((item) => (
        <div key={item.key}>{tick(item.key, item.title)}</div>
      ))}
    </fieldset>
  );
}

function ZoneItems({
  pack,
  tick,
  existing,
}: {
  pack: ZonesPack;
  tick: Tick;
  existing: readonly string[];
}) {
  return (
    <>
      {pack.zones.map((zone) => (
        <fieldset key={zone.key} className={styles.group}>
          <legend className={styles.legend}>{zone.name}</legend>
          {has(existing, zone.name) && (
            <p className={styles.note}>You already have a zone called “{zone.name}”.</p>
          )}
          {zone.tasks.map((task) => (
            <div key={task.key}>
              {tick(zoneTaskKey(zone.key, task.key), task.title, FREQUENCY_WORDS[task.frequency])}
            </div>
          ))}
        </fieldset>
      ))}
    </>
  );
}

function WeekItems({
  pack,
  choices,
  setChoices,
  tick,
}: {
  pack: WeekPack;
  choices: PackChoices;
  setChoices: (change: (c: PackChoices) => PackChoices) => void;
  tick: Tick;
}) {
  const weekStartsOn = useAppStore((s) => s.settings.weekStartsOn);
  const mealsId = useId();
  const week = DAY_NAMES.map((_, i) => ((weekStartsOn + i) % 7) as Weekday);
  const planning = choices.picked.has(pack.mealsOn);
  const setMeal = (day: Weekday, meal: MealKind) => {
    setChoices((c) => ({
      ...c,
      meals: (c.meals ?? pack.meals).map((m, i) => (i === day ? meal : m)),
    }));
  };
  return (
    <>
      <fieldset className={styles.group}>
        <legend className={styles.legend}>Weekly cards, each on its day</legend>
        {pack.jobs.map((job) => {
          const day = choices.days[job.key] ?? job.day;
          return (
            <div key={job.key} className={styles.job}>
              {tick(job.key, job.title)}
              <select
                className={styles.select}
                aria-label={`Day for ${job.title}`}
                value={day}
                disabled={!choices.picked.has(job.key)}
                onChange={(event) => {
                  const next = Number(event.target.value) as Weekday;
                  setChoices((c) => ({ ...c, days: { ...c.days, [job.key]: next } }));
                }}
              >
                {week.map((d) => (
                  <option key={d} value={d}>
                    {DAY_NAMES[d]}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </fieldset>
      {planning && (
        <fieldset className={styles.group} aria-describedby={mealsId}>
          <legend className={styles.legend}>Meals</legend>
          <label className={styles.item}>
            <input
              type="checkbox"
              checked={choices.meals !== null}
              onChange={(event) => {
                const on = event.target.checked;
                setChoices((c) => ({ ...c, meals: on ? [...pack.meals] : null }));
              }}
            />
            <span>Add a meal plan to “Plan meals”</span>
          </label>
          <p id={mealsId} className={styles.note}>
            What kind of meal to cook each day. Untick to skip it.
          </p>
          {addsMealPlan(pack, choices) && (
            <div className={styles.meals}>
              {week.map((d) => (
                <label key={d} className={styles.meal}>
                  <span>{DAY_NAMES[d]}</span>
                  <select
                    className={styles.select}
                    value={choices.meals?.[d] ?? pack.meals[d]}
                    onChange={(event) => {
                      setMeal(d, event.target.value as MealKind);
                    }}
                  >
                    {MEAL_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {MEAL_NAMES[kind]}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          )}
        </fieldset>
      )}
    </>
  );
}
