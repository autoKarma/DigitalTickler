import { describe, expect, it } from 'vitest';
import { fixedClock } from '../clock';
import {
  BUILT_IN_CATEGORY_IDS,
  categoryProblems,
  createCustomCategory,
  defaultCategories,
  kindOf,
  type Category,
} from './category';
import { sequentialIds } from './ids';

const ctx = () => ({ clock: fixedClock('2026-12-02T10:00:00Z'), newId: sequentialIds('cat') });

describe('defaultCategories', () => {
  it('creates the five built-in categories in order, each its own kind', () => {
    const cats = defaultCategories(ctx());
    expect(cats.map((c) => c.id)).toEqual([...BUILT_IN_CATEGORY_IDS]);
    expect(cats.map((c) => c.kind)).toEqual([...BUILT_IN_CATEGORY_IDS]);
    expect(cats.map((c) => c.name)).toEqual(['Daily', 'Recurring', 'One-time', 'Idea', 'Project']);
    expect(cats.map((c) => c.order)).toEqual([0, 1, 2, 3, 4]);
  });

  it('leaves colors to the theme defaults and marks them built in', () => {
    for (const c of defaultCategories(ctx())) {
      expect(c.color).toBeNull();
      expect(c.builtIn).toBe(true);
      expect(c.createdAt).toBe('2026-12-02T10:00:00.000Z');
      expect(categoryProblems(c)).toEqual([]);
    }
  });

  it('gives the recurring category no default frequency (chosen per card)', () => {
    const recurring = defaultCategories(ctx()).find((c) => c.id === 'recurring');
    expect(recurring?.defaultFrequency).toBeNull();
  });
});

describe('createCustomCategory', () => {
  it('creates a custom category with a generated id, trimmed name, color and frequency', () => {
    const cat = createCustomCategory(
      {
        name: '  Kids  ',
        kind: 'recurring',
        color: '#FFCC99',
        defaultFrequency: 'weekly',
        order: 5,
      },
      ctx(),
    );
    expect(cat).toEqual<Category>({
      id: 'cat-1',
      name: 'Kids',
      kind: 'recurring',
      color: '#ffcc99',
      defaultFrequency: 'weekly',
      builtIn: false,
      order: 5,
      createdAt: '2026-12-02T10:00:00.000Z',
      updatedAt: '2026-12-02T10:00:00.000Z',
    });
  });

  it('defaults frequency to none', () => {
    const cat = createCustomCategory(
      { name: 'Errands', kind: 'oneTime', color: '#eeeeee', order: 6 },
      ctx(),
    );
    expect(cat.defaultFrequency).toBeNull();
  });
});

describe('categoryProblems', () => {
  const base = createCustomCategory(
    { name: 'Garden', kind: 'recurring', color: '#cceecc', defaultFrequency: 'monthly', order: 5 },
    ctx(),
  );
  const codes = (c: Category) => categoryProblems(c).map((p) => p.code);

  it('accepts a valid custom category', () => {
    expect(codes(base)).toEqual([]);
  });

  it('requires a non-blank name', () => {
    expect(codes({ ...base, name: '   ' })).toEqual(['nameRequired']);
  });

  it.each(['red', '#ggg000', '#12345', 'cceecc'])('rejects color %s', (color) => {
    expect(codes({ ...base, color })).toEqual(['invalidColor']);
  });

  it('accepts a 3-digit hex color', () => {
    expect(codes({ ...base, color: '#abc' })).toEqual([]);
  });

  it('requires a custom category to have its own color', () => {
    expect(codes({ ...base, color: null })).toEqual(['colorRequired']);
  });

  it('only allows a default frequency on recurring categories', () => {
    expect(codes({ ...base, kind: 'oneTime' })).toEqual(['frequencyNotAllowed']);
  });

  it('rejects an unknown kind', () => {
    expect(codes({ ...base, kind: 'chore' as never, defaultFrequency: null })).toEqual([
      'invalidKind',
    ]);
  });
});

describe('kindOf', () => {
  const cats = [
    ...defaultCategories(ctx()),
    createCustomCategory({ name: 'Kids', kind: 'daily', color: '#ffddee', order: 5 }, ctx()),
  ];

  it('returns the behavior kind for built-in and custom categories', () => {
    expect(kindOf('idea', cats)).toBe('idea');
    expect(kindOf('cat-1', cats)).toBe('daily');
  });

  it('returns undefined for an unknown category', () => {
    expect(kindOf('missing', cats)).toBeUndefined();
  });
});
