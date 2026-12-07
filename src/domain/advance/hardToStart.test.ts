import { describe, expect, it } from 'vitest';
import { createCompletion, type CompletionRecord } from '../model/completion';
import type { CompletionOutcome } from '../model/completion';
import { askedHardToStart, breakIntoSteps, looksHardToStart, projectDraft } from './hardToStart';
import { active, CLASSIC, d, SETTINGS, testCtx } from './testkit';

/** A record made at `at` (an ISO time) for `card`. */
function record(cardId: string, outcome: CompletionOutcome, at: string): CompletionRecord {
  return createCompletion({ cardId, date: d(at.slice(0, 10)), outcome }, testCtx(at));
}

const skips = (cardId: string, ...days: string[]) =>
  days.map((day) => record(cardId, 'skipped', `${day}T09:00:00Z`));

describe('looksHardToStart (WL 8.10, D-170, D-171)', () => {
  it('asks after the number of skips set in Settings (D-171)', () => {
    const card = active({ categoryId: 'oneTime' });
    const two = skips(card.id, '2026-12-01', '2026-12-02');
    expect(looksHardToStart(card, 'oneTime', two, 2)).toBe(true);
    const five = skips(card.id, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04');
    expect(looksHardToStart(card, 'oneTime', five, 5)).toBe(false);
    five.push(...skips(card.id, '2026-12-05'));
    expect(looksHardToStart(card, 'oneTime', five, 5)).toBe(true);
  });

  it('asks on the third skip of a one-time or recurring card', () => {
    const card = active({ categoryId: 'oneTime' });
    expect(looksHardToStart(card, 'oneTime', skips(card.id, '2026-12-01', '2026-12-02'), 3)).toBe(
      false,
    );
    const three = skips(card.id, '2026-12-01', '2026-12-02', '2026-12-03');
    expect(looksHardToStart(card, 'oneTime', three, 3)).toBe(true);
    const repeating = active({ categoryId: 'recurring' });
    expect(
      looksHardToStart(
        repeating,
        'recurring',
        skips(repeating.id, '2026-12-01', '2026-12-02', '2026-12-03'),
        3,
      ),
    ).toBe(true);
  });

  it('counts only the skips since the card was last done', () => {
    const card = active({ categoryId: 'recurring' });
    const records = [
      ...skips(card.id, '2026-11-20', '2026-11-21'),
      record(card.id, 'completed', '2026-11-22T09:00:00Z'),
      ...skips(card.id, '2026-11-23', '2026-11-24'),
    ];
    expect(looksHardToStart(card, 'recurring', records, 3)).toBe(false);
    records.push(...skips(card.id, '2026-11-25'));
    expect(looksHardToStart(card, 'recurring', records, 3)).toBe(true);
  });

  it('counts only the skips since it last asked, so it asks again after three more', () => {
    const records = skips('x', '2026-12-01', '2026-12-02', '2026-12-03');
    const card = { ...active({ categoryId: 'oneTime' }), id: 'x' };
    const asked = askedHardToStart(card, testCtx('2026-12-03T10:00:00Z'));
    expect(asked.nudgedAt).toBe('2026-12-03T10:00:00.000Z');
    expect(looksHardToStart(asked, 'oneTime', records, 3)).toBe(false);
    records.push(...skips('x', '2026-12-04', '2026-12-05'));
    expect(looksHardToStart(asked, 'oneTime', records, 3)).toBe(false);
    records.push(...skips('x', '2026-12-06'));
    expect(looksHardToStart(asked, 'oneTime', records, 3)).toBe(true);
  });

  it('a skip recorded later for an earlier day (catch-up) still counts', () => {
    const card = active({ categoryId: 'recurring' });
    const records = [
      record(card.id, 'completed', '2026-12-04T09:00:00Z'),
      ...skips(card.id, '2026-12-05', '2026-12-06'),
      // Caught up on Dec 7 for Dec 1: recorded after the completion.
      createCompletion(
        { cardId: card.id, date: d('2026-12-01'), outcome: 'skipped' },
        testCtx('2026-12-07T08:00:00Z'),
      ),
    ];
    expect(looksHardToStart(card, 'recurring', records, 3)).toBe(true);
  });

  it('never asks about daily cards, ideas, projects, subtasks, or cards no longer active', () => {
    const three = (id: string) => skips(id, '2026-12-01', '2026-12-02', '2026-12-03');
    const daily = active({ categoryId: 'daily' });
    expect(looksHardToStart(daily, 'daily', three(daily.id), 3)).toBe(false);
    const idea = active({ categoryId: 'idea' });
    expect(looksHardToStart(idea, 'idea', three(idea.id), 3)).toBe(false);
    const subtask = active({ categoryId: 'oneTime', projectId: 'p' });
    expect(looksHardToStart(subtask, 'oneTime', three(subtask.id), 3)).toBe(false);
    const done = { ...active({ categoryId: 'oneTime' }), status: 'done' as const };
    expect(looksHardToStart(done, 'oneTime', three(done.id), 3)).toBe(false);
    const unknown = active({ categoryId: 'oneTime' });
    expect(looksHardToStart(unknown, undefined, three(unknown.id), 3)).toBe(false);
  });

  it('ignores other cards’ records', () => {
    const card = active({ categoryId: 'oneTime' });
    expect(
      looksHardToStart(
        card,
        'oneTime',
        skips('other', '2026-12-01', '2026-12-02', '2026-12-03'),
        3,
      ),
    ).toBe(false);
  });
});

describe('breakIntoSteps (WL 8.10.3, D-170)', () => {
  const ctx = () => testCtx('2026-12-06T20:00:00Z');
  const today = d('2026-12-06');

  it('in Classic, files the steps a week from today (D-172)', () => {
    const card = active({ categoryId: 'oneTime', title: 'Do taxes' });
    const result = breakIntoSteps(card, 'oneTime', ['Find forms'], today, CLASSIC, ctx());
    expect(result.steps.map((s) => [s.tabId, s.dueDate])).toEqual([[null, '2026-12-13']]);
  });

  it('makes a one-time card per step, all behind Next week, and finishes the original', () => {
    const card = active({
      categoryId: 'oneTime',
      title: 'Do taxes',
      color: '#aabbcc',
      zoneId: 'z',
    });
    const result = breakIntoSteps(
      card,
      'oneTime',
      ['Find forms', '  ', ' Call accountant '],
      today,
      SETTINGS,
      ctx(),
    );
    expect(
      result.steps.map((s) => [s.title, s.categoryId, s.status, s.tabId, s.dueDate, s.filedOn]),
    ).toEqual([
      ['Find forms', 'oneTime', 'active', 'nextWeek', null, '2026-12-06'],
      ['Call accountant', 'oneTime', 'active', 'nextWeek', null, '2026-12-06'],
    ]);
    // The steps keep the card's color and zone.
    expect(result.steps.map((s) => [s.color, s.zoneId])).toEqual([
      ['#aabbcc', 'z'],
      ['#aabbcc', 'z'],
    ]);
    expect(new Set(result.steps.map((s) => s.id)).size).toBe(2);
    expect(result.original).toMatchObject({
      id: card.id,
      status: 'done',
      doneAt: '2026-12-06T20:00:00.000Z',
    });
  });

  it('a repeating card keeps repeating; the steps are added', () => {
    const card = active({ categoryId: 'recurring', title: 'Clean garage' });
    const result = breakIntoSteps(card, 'recurring', ['Sort boxes'], today, SETTINGS, ctx());
    expect(result.original).toBe(card);
    expect(result.steps).toHaveLength(1);
  });

  it('with no steps typed, changes nothing', () => {
    const card = active({ categoryId: 'oneTime' });
    expect(breakIntoSteps(card, 'oneTime', ['', ' '], today, SETTINGS, ctx())).toEqual({
      original: card,
      steps: [],
    });
  });
});

describe('projectDraft (WL 8.10.2, D-170)', () => {
  it('turns the card into a project with no repeat and an empty checklist line ready', () => {
    const card = active({
      categoryId: 'recurring',
      title: 'Clean garage',
      recurrence: {
        freq: 'weekly',
        interval: 1,
        byWeekday: [6],
        start: d('2026-12-05'),
        end: { type: 'never' },
      },
    });
    const draft = projectDraft(card, testCtx());
    expect(draft).toMatchObject({
      id: card.id,
      title: 'Clean garage',
      categoryId: 'project',
      recurrence: null,
    });
    expect(draft.details.at(-1)).toMatchObject({ type: 'checklist', text: '', checked: false });
    expect(draft.details).toHaveLength(card.details.length + 1);
  });
});
