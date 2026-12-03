import { describe, expect, it } from 'vitest';
import { localDate } from '@domain/model';
import { formatLongDate } from './formatDate';

describe('formatLongDate', () => {
  it.each([
    ['2026-12-03', 'Thursday, December 3'],
    ['2028-02-29', 'Tuesday, February 29'],
    ['2027-01-01', 'Friday, January 1'],
  ])('%s → %s', (date, text) => {
    expect(formatLongDate(localDate(date), 'en-US')).toBe(text);
  });
});
