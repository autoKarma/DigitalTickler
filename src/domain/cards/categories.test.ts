import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import { createCard } from '../model/card';
import { createCustomCategory, defaultCategories, type Category } from '../model/category';
import { sequentialIds, type ModelContext } from '../model/ids';
import { localDate } from '../model/localDate';
import {
  CATEGORY_NAME_MAX,
  categoryNameProblem,
  defaultRuleFor,
  editCategory,
  moveTargets,
  newCategory,
  typeChange,
} from './categories';

const ctx: ModelContext = { clock: fixedClock('2026-12-05T12:00:00Z'), newId: sequentialIds('k') };
const later: ModelContext = { ...ctx, clock: fixedClock('2026-12-06T09:00:00Z') };
const builtIns = defaultCategories(ctx);
const chores = createCustomCategory(
  { name: 'Chores', kind: 'recurring', color: '#cfe8d5', defaultFrequency: 'weekly', order: 5 },
  ctx,
);
const errands = createCustomCategory(
  { name: 'Errands', kind: 'oneTime', color: '#ffd8b0', order: 6 },
  ctx,
);
const all: Category[] = [...builtIns, chores, errands];
const byId = (id: string) => {
  const found = all.find((c) => c.id === id);
  if (!found) throw new Error(id);
  return found;
};
const today = localDate('2026-12-05'); // a Saturday

describe('categoryNameProblem', () => {
  it('needs a name', () => {
    expect(categoryNameProblem('  ', all)).toBe('nameRequired');
  });

  it('refuses a name longer than the limit', () => {
    expect(categoryNameProblem('x'.repeat(CATEGORY_NAME_MAX), all)).toBeNull();
    expect(categoryNameProblem('x'.repeat(CATEGORY_NAME_MAX + 1), all)).toBe('nameTooLong');
  });

  it('refuses a name another type has, built-in or not, ignoring case and spaces', () => {
    expect(categoryNameProblem(' daily ', all)).toBe('nameTaken');
    expect(categoryNameProblem('CHORES', all)).toBe('nameTaken');
    expect(categoryNameProblem('Garden', all)).toBeNull();
  });

  it('lets a type keep its own name', () => {
    expect(categoryNameProblem('chores', all, chores.id)).toBeNull();
  });
});

describe('newCategory', () => {
  it('makes a custom type at the end of the list', () => {
    const result = newCategory(
      { name: ' Garden ', kind: 'recurring', color: '#B7E4C7', defaultFrequency: 'monthly' },
      all,
      ctx,
    );
    expect(result).toMatchObject({
      ok: true,
      category: {
        name: 'Garden',
        kind: 'recurring',
        color: '#b7e4c7',
        defaultFrequency: 'monthly',
        builtIn: false,
        order: 7,
      },
    });
  });

  it('drops a default frequency for a type that does not repeat', () => {
    const result = newCategory(
      { name: 'Calls', kind: 'oneTime', color: '#ffd8b0', defaultFrequency: 'weekly' },
      all,
      ctx,
    );
    expect(result.ok && result.category.defaultFrequency).toBeNull();
  });

  it('says what is wrong with the name', () => {
    expect(newCategory({ name: 'Idea', kind: 'idea', color: '#ffd8b0' }, all, ctx)).toEqual({
      ok: false,
      problem: 'nameTaken',
    });
  });

  it('refuses a color that is not a hex color', () => {
    expect(newCategory({ name: 'Calls', kind: 'oneTime', color: 'pink' }, all, ctx)).toEqual({
      ok: false,
      problem: 'invalidColor',
    });
  });
});

describe('editCategory', () => {
  it('renames a custom type and changes its color and frequency', () => {
    const result = editCategory(
      chores,
      { name: 'House', color: '#FFE5A3', defaultFrequency: null },
      all,
      later,
    );
    expect(result).toEqual({
      ok: true,
      category: {
        ...chores,
        name: 'House',
        color: '#ffe5a3',
        defaultFrequency: null,
        updatedAt: '2026-12-06T09:00:00.000Z',
      },
    });
  });

  it('changes a built-in type’s color and back to its default', () => {
    const daily = byId('daily');
    const peach = editCategory(daily, { color: '#ffd8b0' }, all, later);
    expect(peach.ok && peach.category.color).toBe('#ffd8b0');
    const back = editCategory({ ...daily, color: '#ffd8b0' }, { color: null }, all, later);
    expect(back.ok && back.category.color).toBeNull();
  });

  it('gives Recurring a default frequency', () => {
    const result = editCategory(byId('recurring'), { defaultFrequency: 'yearly' }, all, later);
    expect(result.ok && result.category.defaultFrequency).toBe('yearly');
  });

  it('keeps the built-in names (D-152)', () => {
    expect(editCategory(byId('daily'), { name: 'Every day' }, all, later)).toEqual({
      ok: false,
      problem: 'builtInName',
    });
    // Sending its own name is not a rename.
    expect(editCategory(byId('daily'), { name: 'Daily' }, all, later).ok).toBe(true);
  });

  it('a custom type needs a color of its own', () => {
    expect(editCategory(chores, { color: null }, all, later)).toEqual({
      ok: false,
      problem: 'colorRequired',
    });
  });

  it('refuses a frequency on a type that does not repeat, and a taken name', () => {
    expect(editCategory(errands, { defaultFrequency: 'daily' }, all, later)).toEqual({
      ok: false,
      problem: 'frequencyNotAllowed',
    });
    expect(editCategory(errands, { name: 'chores' }, all, later)).toEqual({
      ok: false,
      problem: 'nameTaken',
    });
  });
});

describe('moveTargets', () => {
  it('offers the other types that work the same way, built-in first', () => {
    const garden = createCustomCategory(
      { name: 'Garden', kind: 'recurring', color: '#b7e4c7', order: 7 },
      ctx,
    );
    expect(moveTargets(chores, [...all, garden]).map((c) => c.name)).toEqual([
      'Recurring',
      'Garden',
    ]);
    expect(moveTargets(errands, all).map((c) => c.name)).toEqual(['One-time']);
  });
});

describe('defaultRuleFor', () => {
  it('is null without a default frequency', () => {
    expect(defaultRuleFor(errands, today, 0)).toBeNull();
    expect(defaultRuleFor(byId('recurring'), today, 0)).toBeNull();
  });

  it('starts the rule from today, like the quick choices (D-153)', () => {
    expect(defaultRuleFor(chores, today, 0)).toMatchObject({
      freq: 'weekly',
      interval: 1,
      byWeekday: [6],
      start: '2026-12-05',
      end: { type: 'never' },
    });
    const daily = { ...chores, defaultFrequency: 'daily' as const };
    expect(defaultRuleFor(daily, today, 1)).toMatchObject({ freq: 'daily', weekStart: 1 });
    const yearly = { ...chores, defaultFrequency: 'yearly' as const };
    expect(defaultRuleFor(yearly, today, 0)).toMatchObject({ freq: 'yearly', start: '2026-12-05' });
    const monthly = { ...chores, defaultFrequency: 'monthly' as const };
    expect(defaultRuleFor(monthly, today, 0)).toMatchObject({ freq: 'monthly' });
  });
});

describe('typeChange', () => {
  const card = createCard({ categoryId: 'oneTime', title: 'Mop' }, ctx);

  it('fills in the type’s default repeat when the card has none yet (D-153)', () => {
    expect(typeChange(card, chores, today, 0)).toMatchObject({
      categoryId: chores.id,
      recurrence: { freq: 'weekly', byWeekday: [6] },
    });
  });

  it('keeps a repeat the card already has', () => {
    const rule = defaultRuleFor({ ...chores, defaultFrequency: 'daily' }, today, 0);
    const withRule = { ...card, recurrence: rule };
    expect(typeChange(withRule, chores, today, 0)).toEqual({ categoryId: chores.id });
  });

  it('only changes the type when there is no default', () => {
    expect(typeChange(card, errands, today, 0)).toEqual({ categoryId: errands.id });
  });
});
