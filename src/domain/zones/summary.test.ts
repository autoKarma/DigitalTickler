import { describe, expect, it } from 'vitest';
import type { Zone, ZoneTask } from '../model/zone';
import { sortZones, zoneSummary, zoneSummaryText } from './summary';

const task = (id: string, cardId: string | null): ZoneTask => ({
  id,
  title: id,
  frequency: 'weekly',
  cardId,
});

const zone = (name: string, tasks: ZoneTask[]): Zone => ({
  id: name,
  name,
  color: null,
  tasks,
  ownerId: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

describe('zoneSummary (part 8.1)', () => {
  it('counts the tasks and those whose card still exists', () => {
    const kitchen = zone('Kitchen', [task('a', 'c1'), task('b', null), task('c', 'gone')]);
    expect(zoneSummary(kitchen, new Set(['c1']))).toEqual({ tasks: 3, withCards: 1 });
  });

  it('handles a zone with no tasks', () => {
    expect(zoneSummary(zone('Garage', []), new Set())).toEqual({ tasks: 0, withCards: 0 });
  });
});

describe('zoneSummaryText', () => {
  it.each([
    [{ tasks: 0, withCards: 0 }, 'No tasks yet'],
    [{ tasks: 1, withCards: 0 }, '1 task, no cards yet'],
    [{ tasks: 1, withCards: 1 }, '1 task, with its card'],
    [{ tasks: 6, withCards: 4 }, '6 tasks, 4 with cards'],
    [{ tasks: 6, withCards: 1 }, '6 tasks, 1 with a card'],
    [{ tasks: 3, withCards: 3 }, '3 tasks, all with cards'],
    [{ tasks: 3, withCards: 0 }, '3 tasks, no cards yet'],
  ])('%o → %s', (summary, text) => {
    expect(zoneSummaryText(summary)).toBe(text);
  });
});

describe('sortZones', () => {
  it('sorts by name, ignoring case and accents, without changing the input', () => {
    const zones = [zone('garage', []), zone('Bathroom', []), zone('Éntryway', [])];
    expect(sortZones(zones).map((z) => z.name)).toEqual(['Bathroom', 'Éntryway', 'garage']);
    expect(zones[0]?.name).toBe('garage');
  });
});
