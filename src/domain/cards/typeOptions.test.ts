import { describe, expect, it } from 'vitest';
import { active, CATEGORIES } from '../advance/testkit';
import type { RecurrenceRule } from '../model/recurrence';
import { frequencyChange, typeKeyOf, typeName, typeOptions } from './typeOptions';

const mondays: RecurrenceRule = {
  freq: 'weekly',
  interval: 1,
  byWeekday: [1],
  start: '2026-11-30' as RecurrenceRule['start'],
  end: { type: 'never' },
};

describe('the type row (D-174)', () => {
  it('lists each type once in the other modes', () => {
    expect(typeOptions(CATEGORIES, 'daysSeasons').map((o) => o.name)).toEqual([
      'Daily',
      'Recurring',
      'One-time',
      'Idea',
      'Project',
    ]);
  });

  it('in Daily / Weekly / Monthly, Recurring becomes Weekly and Monthly', () => {
    const options = typeOptions(CATEGORIES, 'broad');
    expect(options.map((o) => [o.key, o.categoryId, o.tabId, o.name])).toEqual([
      ['daily', 'daily', null, 'Daily'],
      ['recurring:weekly', 'recurring', 'weekly', 'Weekly'],
      ['recurring:monthly', 'recurring', 'monthly', 'Monthly'],
      ['oneTime', 'oneTime', null, 'One-time'],
      ['idea', 'idea', null, 'Idea'],
      ['project', 'project', null, 'Project'],
    ]);
  });

  it('shows Weekly or Monthly as picked by the card’s tab, else by its schedule', () => {
    const card = (o: object) => active({ categoryId: 'recurring', ...o });
    expect(typeKeyOf(card({ tabId: 'monthly' }), 'broad')).toBe('recurring:monthly');
    expect(typeKeyOf(card({ recurrence: mondays }), 'broad')).toBe('recurring:weekly');
    expect(typeKeyOf(card({}), 'broad')).toBe('recurring:weekly');
    expect(typeKeyOf(card({ tabId: 'monthly' }), 'classic')).toBe('recurring');
    expect(typeKeyOf(active({ categoryId: 'idea' }), 'broad')).toBe('idea');
  });

  it('picking Weekly or Monthly files the card behind that tab, keeping a schedule that suits it', () => {
    const [, weekly, monthly] = typeOptions(CATEGORIES, 'broad');
    if (!weekly || !monthly) throw new Error('missing');
    const card = active({
      categoryId: 'oneTime',
      recurrence: mondays,
      dueDate: '2026-12-09' as never,
    });
    expect(frequencyChange(card, weekly)).toEqual({
      categoryId: 'recurring',
      tabId: 'weekly',
      dueDate: null,
      recurrence: mondays,
    });
    expect(frequencyChange(card, monthly)).toMatchObject({ tabId: 'monthly', recurrence: null });
  });

  it('picking another type takes the card out of Weekly or Monthly', () => {
    const idea = typeOptions(CATEGORIES, 'broad').find((o) => o.key === 'idea');
    if (!idea) throw new Error('missing');
    expect(frequencyChange(active({ categoryId: 'recurring', tabId: 'weekly' }), idea)).toEqual({
      tabId: null,
    });
    expect(frequencyChange(active({ categoryId: 'oneTime', tabId: 'someday' }), idea)).toEqual({});
  });
});

describe('typeName (D-174)', () => {
  const repeating = { categoryId: 'recurring', tabId: null, recurrence: null };
  it('names a repeating card by its tab in Daily / Weekly / Monthly', () => {
    expect(typeName({ ...repeating, tabId: 'monthly' }, CATEGORIES, 'broad')).toBe('Monthly');
    expect(typeName({ ...repeating, tabId: 'weekly' }, CATEGORIES, 'broad')).toBe('Weekly');
    expect(typeName({ ...repeating, recurrence: mondays }, CATEGORIES, 'broad')).toBe('Weekly');
    expect(typeName(repeating, CATEGORIES, 'broad')).toBe('Weekly');
  });
  it('uses the type name for other cards and other modes, and nothing for an unknown type', () => {
    expect(typeName({ ...repeating, tabId: 'monthly' }, CATEGORIES, 'classic')).toBe('Recurring');
    expect(typeName({ ...repeating, categoryId: 'idea' }, CATEGORIES, 'broad')).toBe('Idea');
    expect(typeName({ ...repeating, categoryId: 'gone' }, CATEGORIES, 'broad')).toBe('');
  });
});
