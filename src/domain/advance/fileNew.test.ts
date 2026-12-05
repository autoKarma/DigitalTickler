import { describe, expect, it } from 'vitest';
import { createCard, type Card, type CardInput } from '../model';
import { fileNewCard, fileNewCardIn, filingPreview, saveCardEdits } from './fileNew';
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

  it('keeps an idea’s notes and checklist as they are, with no subtask cards (WL 7.7.4.4)', () => {
    const details = [
      { id: 'n', type: 'text' as const, text: 'A class on Saturdays?' },
      {
        id: 'a',
        type: 'checklist' as const,
        text: 'Find a studio',
        checked: true,
        subtaskCardId: null,
      },
      {
        id: 'b',
        type: 'checklist' as const,
        text: 'Buy clay',
        checked: false,
        subtaskCardId: null,
      },
    ];
    const result = fileNewCard(
      draft({ categoryId: 'idea', title: 'Learn pottery', details }),
      'idea',
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({ ok: true, card: { tabId: 'someday', details } });
  });

  it('files a custom category that behaves like an idea in Someday too', () => {
    expect(
      fileNewCard(draft({ categoryId: 'dreams' }), 'idea', today, SETTINGS, ctx),
    ).toMatchObject({
      ok: true,
      card: { categoryId: 'dreams', tabId: 'someday', status: 'active' },
    });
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

  it('dates a recurring card with its first occurrence on or after today', () => {
    const tuesdays = {
      freq: 'weekly' as const,
      interval: 1,
      start: d('2026-12-01'),
      byWeekday: [2 as const],
      end: { type: 'never' as const },
    };
    const result = fileNewCard(
      draft({ categoryId: 'recurring', recurrence: tuesdays, tabId: 'spring' }),
      'recurring',
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({ ok: true, card: { dueDate: '2026-12-08', tabId: null } });
    const later = fileNewCard(
      draft({ categoryId: 'recurring', recurrence: { ...tuesdays, start: d('2027-02-01') } }),
      'recurring',
      today,
      SETTINGS,
      ctx,
    );
    expect(later).toMatchObject({ ok: true, card: { dueDate: '2027-02-02' } });
  });

  it('refuses a schedule that never comes up again', () => {
    const ended = fileNewCard(
      draft({
        categoryId: 'recurring',
        recurrence: {
          freq: 'daily',
          interval: 1,
          start: d('2026-11-01'),
          end: { type: 'until', date: d('2026-11-30') },
        },
      }),
      'recurring',
      today,
      SETTINGS,
      ctx,
    );
    expect(ended).toMatchObject({ ok: false, problems: [{ code: 'invalidRecurrence' }] });
  });

  it('drops what does not belong to the chosen type (left over from switching types)', () => {
    const rule = {
      freq: 'daily' as const,
      interval: 1,
      start: today,
      end: { type: 'never' as const },
    };
    const oneTime = fileNewCard(
      draft({ recurrence: rule, dueDate: d('2026-12-10') }),
      'oneTime',
      today,
      SETTINGS,
      ctx,
    );
    expect(oneTime).toMatchObject({ ok: true, card: { recurrence: null, dueDate: '2026-12-10' } });
    const daily = fileNewCard(
      draft({ categoryId: 'daily', recurrence: rule, dueDate: today, tabId: 'someday' }),
      'daily',
      today,
      SETTINGS,
      ctx,
    );
    expect(daily).toMatchObject({
      ok: true,
      card: { recurrence: null, dueDate: null, tabId: null },
    });
  });
});

describe('fileNewCardIn (dropping a card on a tab, D-078)', () => {
  it('fills in the date of a day tab', () => {
    // Thursday 2026-12-03: Mon is 2026-12-07.
    expect(fileNewCardIn(draft(), 'oneTime', 'mon', today, SETTINGS, ctx)).toMatchObject({
      ok: true,
      card: { status: 'active', dueDate: '2026-12-07', tabId: null, filedOn: today },
    });
  });

  it('files in a range tab with no date, replacing a date picked earlier', () => {
    expect(
      fileNewCardIn(
        draft({ dueDate: d('2026-12-05') }),
        'oneTime',
        'nextWeek',
        today,
        SETTINGS,
        ctx,
      ),
    ).toMatchObject({ ok: true, card: { dueDate: null, tabId: 'nextWeek' } });
    expect(
      fileNewCardIn(draft({ categoryId: 'idea' }), 'idea', 'spring', today, SETTINGS, ctx),
    ).toMatchObject({ ok: true, card: { tabId: 'spring' } });
  });

  it('still needs a title', () => {
    expect(
      fileNewCardIn(draft({ title: '' }), 'oneTime', 'mon', today, SETTINGS, ctx),
    ).toMatchObject({ ok: false, problems: [{ code: 'titleRequired' }] });
  });
});

describe('filingPreview (which tab File will use)', () => {
  it('follows the date, then the tab, then the type default', () => {
    expect(filingPreview(draft({ dueDate: d('2026-12-05') }), 'oneTime', today, SETTINGS)).toBe(
      'sat',
    );
    expect(filingPreview(draft({ dueDate: d('2027-02-14') }), 'oneTime', today, SETTINGS)).toBe(
      'winter',
    );
    expect(filingPreview(draft({ tabId: 'nextMonth' }), 'oneTime', today, SETTINGS)).toBe(
      'nextMonth',
    );
    expect(filingPreview(draft(), 'oneTime', today, SETTINGS)).toBeNull();
    expect(filingPreview(draft({ categoryId: 'idea' }), 'idea', today, SETTINGS)).toBe('someday');
    expect(filingPreview(draft({ categoryId: 'daily' }), 'daily', today, SETTINGS)).toBeNull();
  });
});

describe('saveCardEdits (the pencil, WL 7.8)', () => {
  const filed = (input: Partial<CardInput>): Card => {
    const result = fileNewCard(draft(input), 'oneTime', today, SETTINGS, ctx);
    if (!result.ok) throw new Error('not filed');
    return result.card;
  };

  it('keeps the card where it is when only the words change', () => {
    const before = { ...filed({ tabId: 'nextWeek' }), filedOn: d('2026-11-20') };
    const result = saveCardEdits(
      before,
      { ...before, title: ' Call dad ' },
      'oneTime',
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({
      ok: true,
      card: { title: 'Call dad', tabId: 'nextWeek', filedOn: '2026-11-20', status: 'active' },
    });
  });

  it('re-files the card when its date or tab changes', () => {
    const before = filed({ tabId: 'nextWeek' });
    const result = saveCardEdits(
      before,
      { ...before, tabId: null, dueDate: d('2027-01-10') },
      'oneTime',
      d('2026-12-04'),
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({
      ok: true,
      card: { dueDate: '2027-01-10', tabId: null, filedOn: '2026-12-04' },
    });
  });

  it('re-dates a recurring card when its schedule changes', () => {
    const rule = {
      freq: 'daily' as const,
      interval: 1,
      start: today,
      end: { type: 'never' as const },
    };
    const first = fileNewCard(
      draft({ categoryId: 'recurring', recurrence: rule }),
      'recurring',
      today,
      SETTINGS,
      ctx,
    );
    if (!first.ok) throw new Error('not filed');
    const result = saveCardEdits(
      first.card,
      { ...first.card, recurrence: { ...rule, freq: 'weekly', byWeekday: [1] } },
      'recurring',
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({ ok: true, card: { dueDate: '2026-12-07' } });
  });

  it('keeps a done card done', () => {
    const before: Card = { ...filed({ tabId: 'nextWeek' }), status: 'done', doneAt: before0() };
    const result = saveCardEdits(
      before,
      { ...before, title: 'Renamed' },
      'oneTime',
      today,
      SETTINGS,
      ctx,
    );
    expect(result).toMatchObject({ ok: true, card: { status: 'done' } });
  });

  it('lists what is missing, like File', () => {
    const before = filed({ tabId: 'nextWeek' });
    expect(
      saveCardEdits(before, { ...before, title: '' }, 'oneTime', today, SETTINGS, ctx),
    ).toMatchObject({ ok: false, problems: [{ code: 'titleRequired' }] });
  });
});

function before0() {
  return '2026-12-03T12:00:00.000Z';
}
