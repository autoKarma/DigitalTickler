import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import { randomIds, sequentialIds, timestamp } from './ids';

describe('sequentialIds', () => {
  it('produces predictable ids for tests', () => {
    const next = sequentialIds('card');
    expect([next(), next(), next()]).toEqual(['card-1', 'card-2', 'card-3']);
  });

  it('defaults the prefix to "id"', () => {
    expect(sequentialIds()()).toBe('id-1');
  });
});

describe('randomIds', () => {
  it('produces distinct non-empty ids', () => {
    const next = randomIds();
    const ids = new Set(Array.from({ length: 50 }, () => next()));
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('timestamp', () => {
  it('is the clock instant as an ISO string', () => {
    expect(timestamp(fixedClock('2026-03-08T09:30:00Z'))).toBe('2026-03-08T09:30:00.000Z');
  });
});
