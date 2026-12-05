import { describe, expect, it } from 'vitest';
import { describeCounts, formatDay, importErrorText } from './backupWording';

describe('backup wording (part 7.3c)', () => {
  it('describes what a backup or the app holds', () => {
    expect(describeCounts({ cards: 42, routines: 3, types: 2 })).toBe(
      '42 cards, 3 routines and 2 card types of your own',
    );
    expect(describeCounts({ cards: 1, routines: 1, types: 0 })).toBe('1 card and 1 routine');
    expect(describeCounts({ cards: 0, routines: 0, types: 1 })).toBe(
      '0 cards, 0 routines and 1 card type of your own',
    );
  });

  it('formats a day with the year', () => {
    expect(formatDay('2026-12-01T12:00:00.000Z', 'en-US')).toBe('Dec 1, 2026');
  });

  it('puts each refusal into words', () => {
    expect(importErrorText({ code: 'invalidJson' })).toMatch(/isn’t a Digital Tickler backup/);
    expect(importErrorText({ code: 'notABackup' })).toMatch(/isn’t a Digital Tickler backup/);
    expect(importErrorText({ code: 'newerVersion', version: 99 })).toMatch(/newer version/);
    expect(importErrorText({ code: 'unsupportedVersion', version: 'x' })).toMatch(/version/);
    expect(
      importErrorText({ code: 'brokenLink', table: 'cards', id: 'a', field: 'projectId' }),
    ).toMatch(/damaged/);
  });
});
