import { describe, expect, it } from 'vitest';
import type { BulkChange } from '@state/appStore';
import {
  archiveMessage,
  cardCount,
  colorMessage,
  deleteMessage,
  metricsMessage,
  moveMessage,
  restoreMessage,
  retypeMessage,
} from './bulkMessages';

const change = (changed: number, left: BulkChange['left'] = []): BulkChange => ({
  changed: Array.from({ length: changed }, (_, i) => `c${String(i)}`),
  left,
  cardsBefore: [],
  cardsCreated: [],
  routinesBefore: [],
  routinesCreated: [],
});

describe('bulk messages', () => {
  it('counts cards', () => {
    expect(cardCount(1)).toBe('1 card');
    expect(cardCount(4)).toBe('4 cards');
  });

  it('says where cards were moved, and what stayed', () => {
    expect(moveMessage(change(3), 'Someday')).toBe('Moved 3 cards to Someday.');
    expect(moveMessage(change(1, [{ id: 'a', reason: 'repeating' }]), 'Fall')).toBe(
      'Moved 1 card to Fall. 1 repeating card stays on its schedule.',
    );
    expect(
      moveMessage(
        change(0, [
          { id: 'a', reason: 'repeating' },
          { id: 'b', reason: 'repeating' },
          { id: 'c', reason: 'untitled' },
        ]),
        'Fall',
      ),
    ).toBe(
      'No cards moved. 2 repeating cards stay on their schedule. 1 draft has no title, so it wasn’t moved.',
    );
    expect(
      moveMessage(
        change(1, [
          { id: 'b', reason: 'untitled' },
          { id: 'c', reason: 'untitled' },
        ]),
        'Fall',
      ),
    ).toBe('Moved 1 card to Fall. 2 drafts have no title, so they weren’t moved.');
  });

  it('says how many moved cards were paused', () => {
    expect(moveMessage(change(3), 'Someday', { paused: 1, dated: false })).toBe(
      'Moved 3 cards to Someday (1 paused).',
    );
    expect(moveMessage(change(2), 'Saturday', { paused: 2 })).toBe('Paused 2 cards till Saturday.');
    expect(moveMessage(change(1), 'Someday', { paused: 1, dated: false })).toBe(
      'Paused 1 card in Someday.',
    );
  });

  it('archive, restore, retype and delete', () => {
    expect(archiveMessage(change(2))).toBe('Archived 2 cards.');
    expect(restoreMessage(change(2))).toBe('Restored 2 cards.');
    expect(restoreMessage(change(1, [{ id: 'a', reason: 'unchanged' }]))).toBe(
      'Restored 1 card. 1 card’s schedule has ended, so it stays archived.',
    );
    expect(
      restoreMessage(
        change(0, [
          { id: 'a', reason: 'unchanged' },
          { id: 'b', reason: 'unchanged' },
        ]),
      ),
    ).toBe('No cards restored. 2 cards’ schedules have ended, so they stay archived.');
    expect(retypeMessage(change(3), 'Idea')).toBe('Changed 3 cards to Idea.');
    expect(retypeMessage(change(0), 'Idea')).toBe('Nothing changed.');
    expect(deleteMessage(1)).toBe('Deleted 1 card.');
  });

  it('says what color the cards are now (part 7.2d)', () => {
    expect(colorMessage(change(2), 'Seafoam')).toBe('Changed 2 cards to Seafoam.');
    expect(colorMessage(change(1), null)).toBe('Changed 1 card back to its type’s color.');
    expect(colorMessage(change(3), null)).toBe('Changed 3 cards back to their type’s color.');
    expect(colorMessage(change(0), 'Seafoam')).toBe('Nothing changed.');
  });

  it('says what metrics do now, and which cards have none (part 7.2d)', () => {
    expect(metricsMessage(change(2), 'on')).toBe('Turned metrics on for 2 cards.');
    expect(metricsMessage(change(1), 'settings')).toBe('Metrics on 1 card now follow Settings.');
    const none = (n: number) =>
      Array.from({ length: n }, (_, i) => ({ id: `n${String(i)}`, reason: 'noMetrics' as const }));
    expect(metricsMessage(change(0, none(2)), 'off')).toBe(
      'Nothing changed. 2 ideas or projects have no metrics.',
    );
  });
});
