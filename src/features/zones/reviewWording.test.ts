import { describe, expect, it } from 'vitest';
import { localDate as d } from '@domain/model';
import { fileButtonLabel, filedMessage, sectionHint, targetLabel } from './reviewWording';

describe('zone review wording (part 8.3)', () => {
  const today = d('2026-12-03');

  it('says how each section’s cards repeat and when they start', () => {
    expect(sectionHint('today', today, today, false)).toBe('Every day, starting today.');
    expect(sectionHint('week', d('2026-12-05'), today, false)).toBe(
      'Every Saturday, starting Sat, Dec 5.',
    );
    expect(sectionHint('month', d('2026-12-31'), today, true)).toBe(
      'On the last day of each month, starting Thu, Dec 31.',
    );
    expect(sectionHint('month', d('2026-12-22'), today, false)).toBe(
      'On the 22nd of each month, starting Tue, Dec 22.',
    );
    expect(sectionHint('month', d('2026-12-01'), today, false)).toMatch(/^On the 1st/);
    expect(sectionHint('month', d('2026-12-13'), today, false)).toMatch(/^On the 13th/);
    expect(sectionHint('month', d('2026-12-23'), today, false)).toMatch(/^On the 23rd/);
  });

  it('names where a card was put', () => {
    const tabs: Parameters<typeof targetLabel>[1] = [
      { id: 'tue', label: 'Tuesday', abbreviation: 'Tue', colorId: 'day', order: 0 },
    ];
    expect(targetLabel({ tabId: 'tue' }, tabs)).toBe('Tuesday');
    expect(targetLabel({ tabId: 'odd' }, tabs)).toBe('odd');
    expect(targetLabel({ date: d('2026-12-17') }, tabs)).toBe('Thu, Dec 17');
  });

  it('counts the cards on File and in the toast', () => {
    expect(fileButtonLabel(1)).toBe('File 1 card');
    expect(fileButtonLabel(3)).toBe('File 3 cards');
    expect(filedMessage(1, 'Car')).toBe('Filed 1 card for “Car”');
    expect(filedMessage(2, 'Car')).toBe('Filed 2 cards for “Car”');
  });
});
