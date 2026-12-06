import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import { createCard } from '../model/card';
import { sequentialIds, type ModelContext } from '../model/ids';
import { createZone, type Zone } from '../model/zone';
import {
  addZoneTask,
  editZoneTask,
  followTaskTitle,
  removeZoneTask,
  renameZone,
  restoreZoneTask,
  setZoneColor,
  unlinkFromZone,
} from './editing';

const ctx = (now = '2026-12-06T10:00:00Z'): ModelContext => ({
  clock: fixedClock(now),
  newId: sequentialIds('z'),
});
const later = ctx('2026-12-06T11:00:00Z');

function kitchen(): Zone {
  const c = ctx();
  let zone = createZone({ name: 'Kitchen' }, c);
  zone = addZoneTask(zone, 'Wipe counters', c).zone;
  zone = addZoneTask(zone, 'Mop', c, 'monthly').zone;
  return zone;
}

describe('zone editing (part 8.2, D-163)', () => {
  it('renames a zone and sets or clears its color, stamping the change', () => {
    const zone = kitchen();
    const renamed = renameZone(zone, 'Kitchen and pantry', later);
    expect(renamed).toMatchObject({
      name: 'Kitchen and pantry',
      updatedAt: '2026-12-06T11:00:00.000Z',
    });
    expect(setZoneColor(renamed, '#AABBCC', later).color).toBe('#aabbcc');
    expect(setZoneColor(renamed, null, later).color).toBeNull();
  });

  it('adds tasks at the end, weekly unless told otherwise, with no card yet', () => {
    const zone = kitchen();
    expect(zone.tasks.map((t) => [t.title, t.frequency, t.cardId])).toEqual([
      ['Wipe counters', 'weekly', null],
      ['Mop', 'monthly', null],
    ]);
    const { zone: more, task } = addZoneTask(zone, 'Clean fridge', later);
    expect(more.tasks.at(-1)).toEqual(task);
    expect(new Set(more.tasks.map((t) => t.id)).size).toBe(3);
  });

  it('edits a task’s title and frequency; an unknown task changes nothing', () => {
    const zone = kitchen();
    const id = zone.tasks[0]?.id ?? '';
    const edited = editZoneTask(
      zone,
      id,
      { title: 'Wipe the counters', frequency: 'daily' },
      later,
    );
    expect(edited.tasks[0]).toMatchObject({ title: 'Wipe the counters', frequency: 'daily' });
    expect(edited.updatedAt).toBe('2026-12-06T11:00:00.000Z');
    expect(editZoneTask(zone, 'nope', { title: 'x' }, later)).toBe(zone);
  });

  it('removes a task and puts it back where it was', () => {
    const zone = addZoneTask(kitchen(), 'Clean fridge', ctx()).zone;
    const middle = zone.tasks[1]?.id ?? '';
    const { zone: fewer, removed } = removeZoneTask(zone, middle, later);
    expect(fewer.tasks.map((t) => t.title)).toEqual(['Wipe counters', 'Clean fridge']);
    expect(removed).toEqual({ task: zone.tasks[1], index: 1 });
    if (!removed) throw new Error('nothing removed');
    expect(restoreZoneTask(fewer, removed, later).tasks.map((t) => t.title)).toEqual([
      'Wipe counters',
      'Mop',
      'Clean fridge',
    ]);
  });

  it('puts a task back at the end if the list got shorter, and never twice', () => {
    const zone = kitchen();
    const last = zone.tasks[1]?.id ?? '';
    const { zone: fewer, removed } = removeZoneTask(zone, last, later);
    if (!removed) throw new Error('nothing removed');
    const first = fewer.tasks[0]?.id ?? '';
    const shorter = removeZoneTask(fewer, first, later).zone;
    expect(restoreZoneTask(shorter, removed, later).tasks.map((t) => t.title)).toEqual(['Mop']);
    const back = restoreZoneTask(fewer, removed, later);
    expect(restoreZoneTask(back, removed, later)).toBe(back);
    expect(removeZoneTask(zone, 'nope', later)).toEqual({ zone, removed: null });
  });
});

describe('a task’s card (D-163)', () => {
  const card = createCard(
    { categoryId: 'recurring', title: 'Wipe counters', status: 'active', zoneId: 'z1' },
    ctx(),
  );

  it('follows the task’s new title, trimmed', () => {
    expect(followTaskTitle(card, '  Wipe the counters ', later)).toMatchObject({
      title: 'Wipe the counters',
      updatedAt: '2026-12-06T11:00:00.000Z',
    });
  });

  it('keeps its title while the task is blank or already matches', () => {
    expect(followTaskTitle(card, '   ', later)).toBeNull();
    expect(followTaskTitle(card, 'Wipe counters ', later)).toBeNull();
  });

  it('is let go of by its zone', () => {
    expect(unlinkFromZone(card, later)).toMatchObject({ zoneId: null });
    const loose = { ...card, zoneId: null };
    expect(unlinkFromZone(loose, later)).toBe(loose);
  });
});
