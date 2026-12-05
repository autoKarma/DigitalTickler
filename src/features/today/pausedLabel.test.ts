import { describe, expect, it } from 'vitest';
import { localDate as d } from '@domain/model';
import { pausedLabel, pausedMoveMessage } from './pausedLabel';

const today = d('2026-12-03');

describe('pausedLabel (D-139)', () => {
  it('nothing for a card that isn’t paused', () => {
    expect(pausedLabel({ pauses: [] }, today)).toBeUndefined();
    expect(
      pausedLabel({ pauses: [{ from: d('2026-11-01'), until: d('2026-11-05') }] }, today),
    ).toBeUndefined();
  });

  it('a weekday within a week, a date after, nothing in Someday', () => {
    expect(
      pausedLabel({ pauses: [{ from: today, until: d('2026-12-05') }] }, today, 'en-US'),
    ).toEqual({
      short: 'till Sat',
      full: 'Paused until Saturday',
    });
    expect(
      pausedLabel({ pauses: [{ from: today, until: d('2026-12-19') }] }, today, 'en-US'),
    ).toEqual({
      short: 'till Dec 19',
      full: 'Paused until December 19',
    });
    expect(pausedLabel({ pauses: [{ from: today, until: null }] }, today)).toEqual({
      short: '',
      full: 'Paused',
    });
  });
});

describe('pausedMoveMessage', () => {
  it('says how long it is paused, or that it is back', () => {
    const until = (date: string | null) => ({
      pauses: [{ from: today, until: date === null ? null : d(date) }],
    });
    expect(pausedMoveMessage('Stretch', until('2026-12-05'), today, 'Saturday', 'en-US')).toBe(
      'Paused “Stretch” till Sat',
    );
    expect(pausedMoveMessage('Stretch', until(null), today, 'Someday')).toBe(
      'Paused “Stretch” in Someday',
    );
    expect(pausedMoveMessage('Stretch', { pauses: [] }, today, 'Thursday')).toBe(
      '“Stretch” is back on its schedule',
    );
  });
});
