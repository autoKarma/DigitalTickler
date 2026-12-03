import { describe, expect, it } from 'vitest';
import { createCard, type Card, type CardInput } from '../model';
import { fileNewCard } from './fileNew';
import { d, SETTINGS, testCtx } from './testkit';

const ctx = testCtx('2026-12-03T12:00:00Z');
const today = d('2026-12-03');

function draft(input: Partial<CardInput> = {}): Card {
  return createCard({ categoryId: 'oneTime', title: 'Call mom', ...input }, ctx);
}

describe('fileNewCard', () => {
  it('needs a title for every type', () => {
    for (const kind of ['daily', 'recurring', 'oneTime', 'idea', 'project'] as const) {
      const result = fileNewCard(draft({ title: '  ' }), kind, today, SETTINGS, ctx);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.problems.map((p) => p.code)).toContain('titleRequired');
    }
  });

  it('finishes a daily card: it is active from today and needs no tab', () => {
    const result = fileNewCard(
      draft({ categoryId: 'daily', title: ' Make bed ' }),
      'daily',
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({
      ok: true,
      card: { status: 'active', title: 'Make bed', filedOn: today, tabId: null, dueDate: null },
    });
  });

  it('files an idea in Someday unless it already has a tab', () => {
    expect(fileNewCard(draft({ categoryId: 'idea' }), 'idea', today, SETTINGS, ctx)).toMatchObject({
      ok: true,
      card: { status: 'active', tabId: 'someday', filedOn: today },
    });
    expect(
      fileNewCard(draft({ categoryId: 'idea', tabId: 'spring' }), 'idea', today, SETTINGS, ctx),
    ).toMatchObject({ ok: true, card: { tabId: 'spring' } });
  });

  it('needs a tab or a date for one-time cards, and files them there', () => {
    const missing = fileNewCard(draft(), 'oneTime', today, SETTINGS, ctx);
    expect(missing).toMatchObject({ ok: false, problems: [{ code: 'tabOrDateRequired' }] });
    expect(
      fileNewCard(draft({ dueDate: d('2026-12-20') }), 'oneTime', today, SETTINGS, ctx),
    ).toMatchObject({
      ok: true,
      card: { status: 'active', dueDate: '2026-12-20', filedOn: today },
    });
    expect(
      fileNewCard(draft({ tabId: 'nextMonth' }), 'oneTime', today, SETTINGS, ctx),
    ).toMatchObject({ ok: true, card: { tabId: 'nextMonth' } });
  });

  it('files a project in Someday unless it has a tab, with or without subtasks', () => {
    expect(
      fileNewCard(
        draft({ categoryId: 'project', title: 'Garage' }),
        'project',
        today,
        SETTINGS,
        ctx,
      ),
    ).toMatchObject({ ok: true, card: { status: 'active', tabId: 'someday', details: [] } });
    expect(
      fileNewCard(
        draft({ categoryId: 'project', tabId: 'someday' }),
        'project',
        today,
        SETTINGS,
        ctx,
      ),
    ).toMatchObject({ ok: true, card: { tabId: 'someday' } });
  });

  it('needs a repeat schedule for recurring cards', () => {
    const missing = fileNewCard(
      draft({ categoryId: 'recurring' }),
      'recurring',
      today,
      SETTINGS,
      ctx,
    );
    expect(missing).toMatchObject({ ok: false, problems: [{ code: 'recurrenceRequired' }] });
    const weekly = fileNewCard(
      draft({
        categoryId: 'recurring',
        recurrence: {
          freq: 'weekly',
          interval: 1,
          start: today,
          byWeekday: [4],
          end: { type: 'never' },
        },
        dueDate: today,
      }),
      'recurring',
      today,
      SETTINGS,
      ctx,
    );
    expect(weekly).toMatchObject({ ok: true, card: { status: 'active', filedOn: today } });
  });

  it('drops empty checklist rows when it finishes the card', () => {
    const result = fileNewCard(
      draft({
        categoryId: 'daily',
        details: [{ id: 'x', type: 'checklist', text: '', checked: false, subtaskCardId: null }],
      }),
      'daily',
      today,
      SETTINGS,
      ctx,
    );
    expect(result.ok && result.card.details).toEqual([]);
  });
});
