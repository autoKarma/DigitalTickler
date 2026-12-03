import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import { sequentialIds } from './ids';
import { createZone, tasksNeedingCards, zoneProblems, zoneTask, type Zone } from './zone';

const ctx = () => ({ clock: fixedClock('2026-12-02T06:00:00Z'), newId: sequentialIds('z') });

describe('createZone', () => {
  it('creates a zone with no color of its own and no tasks', () => {
    expect(createZone({ name: ' Kitchen ' }, ctx())).toEqual<Zone>({
      id: 'z-1',
      name: 'Kitchen',
      color: null,
      tasks: [],
      ownerId: null,
      createdAt: '2026-12-02T06:00:00.000Z',
      updatedAt: '2026-12-02T06:00:00.000Z',
    });
  });

  it('can have its own color', () => {
    expect(createZone({ name: 'Garage', color: '#AABBCC' }, ctx()).color).toBe('#aabbcc');
  });
});

describe('zoneTask', () => {
  it('creates a task with no card yet', () => {
    expect(zoneTask('Wipe counters', 'daily', ctx())).toEqual({
      id: 'z-1',
      title: 'Wipe counters',
      frequency: 'daily',
      cardId: null,
    });
  });
});

describe('tasksNeedingCards', () => {
  it('returns titled tasks that have no card yet, in order', () => {
    const c = ctx();
    const zone: Zone = {
      ...createZone({ name: 'Kitchen' }, c),
      tasks: [
        zoneTask('Wipe counters', 'daily', c),
        { ...zoneTask('Clean oven', 'monthly', c), cardId: 'card-9' },
        zoneTask('  ', 'weekly', c),
        zoneTask('Mop floor', 'weekly', c),
      ],
    };
    expect(tasksNeedingCards(zone).map((t) => t.title)).toEqual(['Wipe counters', 'Mop floor']);
  });
});

describe('zoneProblems', () => {
  const c = ctx();
  const sweep = zoneTask('Sweep', 'daily', c);
  const base: Zone = { ...createZone({ name: 'Kitchen' }, c), tasks: [sweep] };
  const codes = (z: Zone) => zoneProblems(z).map((p) => p.code);

  it('accepts a valid zone', () => {
    expect(codes(base)).toEqual([]);
  });

  it('requires a name and a valid color', () => {
    expect(codes({ ...base, name: '' })).toEqual(['nameRequired']);
    expect(codes({ ...base, color: 'blue' })).toEqual(['invalidColor']);
  });

  it('rejects an unknown task frequency and repeated task ids', () => {
    expect(codes({ ...base, tasks: [{ ...sweep, frequency: 'yearly' as never }] })).toEqual([
      'invalidFrequency',
    ]);
    expect(codes({ ...base, tasks: [sweep, sweep] })).toEqual(['duplicateTaskId']);
  });
});
