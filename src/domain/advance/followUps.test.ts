import { describe, expect, it } from 'vitest';
import type { Card } from '../model/card';
import { cardProblems } from '../model/card';
import {
  followUpChain,
  followUpOrigin,
  followUpsOf,
  followUpTitle,
  makeFollowUp,
} from './followUps';
import { active, d, testCtx } from './testkit';

/** A one-time card that follows up `of`, made at `at`. */
function followUp(of: Card | string, at = '2026-12-03T09:00:00Z', title = 'Follow up'): Card {
  return {
    ...active({ categoryId: 'oneTime', title }),
    followUpOf: typeof of === 'string' ? of : of.id,
    createdAt: at,
  };
}

describe('followUpTitle (D-191)', () => {
  it('puts "Follow up:" before the original title', () => {
    expect(followUpTitle('Call the doctor')).toBe('Follow up: Call the doctor');
  });

  it('trims the original title', () => {
    expect(followUpTitle('  Call the doctor  ')).toBe('Follow up: Call the doctor');
  });

  it('does not stack the prefix along a chain', () => {
    expect(followUpTitle('Follow up: Call the doctor')).toBe('Follow up: Call the doctor');
    expect(followUpTitle('follow up: call the doctor')).toBe('follow up: call the doctor');
  });

  it('is just "Follow up" for an untitled card', () => {
    expect(followUpTitle('   ')).toBe('Follow up');
  });
});

describe('makeFollowUp (WL "Added later" 1, D-191)', () => {
  const original = active({
    categoryId: 'oneTime',
    title: 'Call the doctor',
    zoneId: 'zone-1',
    ownerId: 'me',
    assigneeId: 'kid',
    color: '#ffcc00',
    status: 'done',
    doneAt: '2026-12-02T12:00:00Z',
    details: [{ id: 'b1', type: 'text', text: 'Dr. Lee, 555-0100' }],
    dueDate: d('2026-12-02'),
  });

  it('is a one-time draft linked to the card it came from', () => {
    const card = makeFollowUp(original, d('2026-12-02'), testCtx());
    expect(card).toMatchObject({
      categoryId: 'oneTime',
      status: 'draft',
      title: 'Follow up: Call the doctor',
      followUpOf: original.id,
      doneAt: null,
    });
    expect(card.id).not.toBe(original.id);
  });

  it('is dated tomorrow, which files it behind Tomorrow in every mode', () => {
    expect(makeFollowUp(original, d('2026-12-02'), testCtx()).dueDate).toBe(d('2026-12-03'));
    expect(makeFollowUp(original, d('2026-12-31'), testCtx()).dueDate).toBe(d('2027-01-01'));
    expect(makeFollowUp(original, d('2028-02-28'), testCtx()).dueDate).toBe(d('2028-02-29'));
    expect(makeFollowUp(original, d('2026-03-07'), testCtx()).dueDate).toBe(d('2026-03-08'));
  });

  it('keeps the zone and the people, but not the notes, color or schedule', () => {
    const card = makeFollowUp(original, d('2026-12-02'), testCtx());
    expect(card).toMatchObject({ zoneId: 'zone-1', ownerId: 'me', assigneeId: 'kid' });
    expect(card).toMatchObject({ details: [], color: null, tabId: null, recurrence: null });
    expect(card.projectId).toBeNull();
  });

  it('takes its times from the clock', () => {
    const card = makeFollowUp(original, d('2026-12-02'), testCtx('2026-12-02T15:30:00Z'));
    expect(card.createdAt).toBe('2026-12-02T15:30:00.000Z');
    expect(card.updatedAt).toBe(card.createdAt);
  });

  it('follows up a follow-up without stacking the title', () => {
    const first = { ...makeFollowUp(original, d('2026-12-02'), testCtx()), id: 'f1' };
    const second = makeFollowUp(first, d('2026-12-03'), testCtx());
    expect(second).toMatchObject({ title: 'Follow up: Call the doctor', followUpOf: 'f1' });
  });

  it('makes a card with no data problems', () => {
    expect(cardProblems(makeFollowUp(original, d('2026-12-02'), testCtx()))).toEqual([]);
  });
});

describe('followUpOrigin', () => {
  const original = active({ categoryId: 'oneTime', title: 'Call the doctor' });

  it('is the card it came from', () => {
    const next = followUp(original);
    expect(followUpOrigin(next, [original, next])).toBe(original);
  });

  it('is null for a card that is not a follow-up', () => {
    expect(followUpOrigin(original, [original])).toBeNull();
  });

  it('is "missing" when the original was deleted', () => {
    const next = followUp('gone');
    expect(followUpOrigin(next, [next])).toBe('missing');
  });
});

describe('followUpsOf', () => {
  it('lists the follow-ups made from a card, oldest first', () => {
    const original = active({ categoryId: 'oneTime' });
    const later = followUp(original, '2026-12-05T09:00:00Z');
    const earlier = followUp(original, '2026-12-03T09:00:00Z');
    const other = active({ categoryId: 'oneTime' });
    expect(followUpsOf(original.id, [later, other, original, earlier])).toEqual([earlier, later]);
    expect(followUpsOf(other.id, [later, other, original, earlier])).toEqual([]);
  });

  it('orders follow-ups made at the same time by id', () => {
    const original = active({ categoryId: 'oneTime' });
    const a = { ...followUp(original), id: 'a' };
    const b = { ...followUp(original), id: 'b' };
    expect(followUpsOf(original.id, [b, a])).toEqual([a, b]);
  });
});

describe('followUpChain (D-191: the whole chain, oldest first)', () => {
  // Called → left a message → called again → booked.
  const called = active({ categoryId: 'oneTime', title: 'Call the doctor' });
  const message = followUp(called, '2026-12-03T09:00:00Z');
  const again = followUp(message, '2026-12-04T09:00:00Z');
  const booked = followUp(again, '2026-12-05T09:00:00Z');
  const unrelated = active({ categoryId: 'oneTime' });
  const all = [booked, unrelated, again, called, message];

  it('is the same whole chain from any card in it', () => {
    const chain = [called, message, again, booked];
    for (const card of chain) expect(followUpChain(card.id, all)).toEqual(chain);
  });

  it('is just the card when it has no links', () => {
    expect(followUpChain(unrelated.id, all)).toEqual([unrelated]);
  });

  it('is empty for an unknown card', () => {
    expect(followUpChain('nope', all)).toEqual([]);
  });

  it('starts at the first card still there when an original was deleted', () => {
    const rest = all.filter((c) => c !== called);
    expect(followUpChain(booked.id, rest)).toEqual([message, again, booked]);
  });

  it('lists two follow-ups of one card one branch at a time, oldest first', () => {
    const branch = followUp(called, '2026-12-06T09:00:00Z');
    const twig = followUp(branch, '2026-12-07T09:00:00Z');
    expect(followUpChain(twig.id, [...all, twig, branch])).toEqual([
      called,
      message,
      again,
      booked,
      branch,
      twig,
    ]);
  });

  it('stops instead of looping on a broken link', () => {
    const a: Card = { ...active({ categoryId: 'oneTime' }), id: 'loop-a', followUpOf: 'loop-b' };
    const b: Card = { ...active({ categoryId: 'oneTime' }), id: 'loop-b', followUpOf: 'loop-a' };
    expect(followUpChain('loop-a', [a, b])).toEqual([b, a]);
    const self: Card = { ...active({ categoryId: 'oneTime' }), id: 'self', followUpOf: 'self' };
    expect(followUpChain('self', [self])).toEqual([self]);
  });
});
