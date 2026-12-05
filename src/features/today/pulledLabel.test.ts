import { describe, expect, it } from 'vitest';
import { localDate as d } from '@domain/model';
import { pulledLabel } from './pulledLabel';

const today = d('2026-12-03'); // Thursday

describe('pulledLabel (D-102)', () => {
  it('names the weekday when its usual day is within the week', () => {
    expect(pulledLabel({ pulledFrom: d('2026-12-05') }, today, 'en-US')).toEqual({
      short: 'From Sat',
      full: 'Pulled from Saturday',
    });
    expect(pulledLabel({ pulledFrom: d('2026-12-09') }, today, 'en-US')?.short).toBe('From Wed');
  });

  it('names the date when it is a week or more away, across a year boundary too', () => {
    expect(pulledLabel({ pulledFrom: d('2026-12-10') }, today, 'en-US')).toEqual({
      short: 'From Dec 10',
      full: 'Pulled from December 10',
    });
    expect(pulledLabel({ pulledFrom: d('2027-01-02') }, d('2026-12-20'), 'en-US')?.short).toBe(
      'From Jan 2',
    );
  });

  it('is undefined for a card that wasn’t pulled', () => {
    expect(pulledLabel({ pulledFrom: null }, today)).toBeUndefined();
  });
});
